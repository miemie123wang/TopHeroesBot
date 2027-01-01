import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHmac } from "node:crypto";
import { fetchApprovedUids } from "../../core/sheet.mjs";
import { redeemAllUids } from "../redeem/redeem-service.mjs";
import { sendDiscord } from "../../core/discord.mjs";

const QUEUE_FILE = "pending_codes.json";
const PROGRESS_FILE = "redemption_progress.json";
const RETRY_DELAY_MS = 20 * 60_000;
const MAX_ACCOUNT_ATTEMPTS = 5;
const MAX_NO_PROGRESS_RATE_LIMITS = 3;

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf-8"));
}

function saveProgress(progress) {
  writeFileSync(PROGRESS_FILE, `${JSON.stringify(progress, null, 2)}\n`);
}

function accountKey(uid, secret) {
  return createHmac("sha256", secret).update(String(uid)).digest("hex");
}

function isTerminal(item) {
  return ["success", "already", "account-failed"].includes(item?.status);
}

async function main() {
  const queue = readJson(QUEUE_FILE, []);
  const progress = readJson(PROGRESS_FILE, {});
  if (!Array.isArray(queue) || !progress || Array.isArray(progress)) {
    throw new Error("兌換隊列或進度格式錯誤");
  }

  const resumeCode = String(process.env.REDEEM_RESUME_CODE || "").trim();
  const pending = resumeCode
    ? queue.find(item => item.code === resumeCode)
    : queue.find(item => {
        const status = progress[item.code]?.status;
        const cooling = Date.parse(progress[item.code]?.retryAt || "") > Date.now();
        return !["completed", "invalid", "paused"].includes(status) && !cooling;
      });
  if (!pending) {
    console.log("沒有待處理兌換碼");
    return;
  }

  const code = pending.code;
  const state = progress[code] || { status: "pending", accounts: {} };
  if (resumeCode && state.status === "paused") {
    state.status = "pending";
    state.retryAt = null;
    state.noProgressRateLimits = 0;
  }
  state.accounts ||= {};
  progress[code] = state;
  if (Date.parse(state.retryAt || "") > Date.now()) {
    console.log(`兌換碼 ${code} 限流冷卻中，到 ${state.retryAt} 再試`);
    return;
  }

  const secret = process.env.APPS_SCRIPT_KEY;
  if (!secret) throw new Error("缺少 APPS_SCRIPT_KEY");
  const uids = await fetchApprovedUids();
  if (!uids.length) throw new Error("沒有已 Approved 的帳號，保留隊列");
  const todo = uids.filter(uid => !isTerminal(state.accounts[accountKey(uid, secret)]));
  if (!todo.length) {
    state.status = "completed";
    state.completedAt = new Date().toISOString();
    saveProgress(progress);
    console.log(`兌換碼 ${code} 已全部處理`);
    return;
  }

  const terminalBefore = uids.length - todo.length;
  console.log(`處理兌換碼 ${code}：本次待處理 ${todo.length}/${uids.length} 個帳號`);
  const summary = await redeemAllUids(code, todo, {
    validateFirst: true,
    concurrency: 1,
    staggerMs: 2500,
    firstRedeemOptions: {
      loginOptions: { device: "mobile", maxRetries: 1, preDelayMin: 0, preDelayMax: 0 },
      loginDelayMs: 1000
    },
    redeemOptions: {
      loginOptions: { device: "mobile", maxRetries: 1, preDelayMin: 0, preDelayMax: 0 },
      loginDelayMs: 1000
    }
  });

  const now = new Date().toISOString();
  for (const result of summary.results) {
    if (result.skipped) continue;
    const key = accountKey(result.uid, secret);
    const previous = state.accounts[key] || { attempts: 0 };
    const attempts = previous.attempts + 1;
    const status = result.success ? "success" :
      result.code === "ALREADY_REDEEMED" ? "already" :
      result.code === "PERSONAL_LIMIT" ? "already" :
      result.scope === "global"
        ? "pending"
        : result.code === "RATE_LIMITED"
          ? "pending"
          : attempts >= MAX_ACCOUNT_ATTEMPTS
            ? "account-failed"
            : "pending";
    state.accounts[key] = { status, attempts, lastCode: result.code, updatedAt: now };
  }

  if (summary.stopResult?.scope === "global") {
    state.status = "invalid";
    state.completedAt = now;
  } else if (summary.stopResult?.code === "RATE_LIMITED") {
    state.status = "pending";
    state.retryAt = new Date(Date.now() + RETRY_DELAY_MS).toISOString();
  } else {
    state.status = "pending";
    state.retryAt = null;
  }

  const remaining = uids.filter(uid => !isTerminal(state.accounts[accountKey(uid, secret)]));
  if (summary.stopResult?.code === "RATE_LIMITED") {
    state.noProgressRateLimits = remaining.length === uids.length - terminalBefore
      ? Number(state.noProgressRateLimits || 0) + 1
      : 0;
    if (state.noProgressRateLimits >= MAX_NO_PROGRESS_RATE_LIMITS) {
      state.status = "paused";
      state.retryAt = null;
    }
  } else {
    state.noProgressRateLimits = 0;
  }
  if (state.status === "pending" && !remaining.length) {
    state.status = "completed";
    state.completedAt = now;
  }
  saveProgress(progress);

  const successful = Object.values(state.accounts).filter(item => item.status === "success").length;
  const failed = Object.values(state.accounts).filter(item => item.status === "account-failed").length;
  const already = Object.values(state.accounts).filter(item => item.status === "already").length;
  const status = state.status === "completed" ? "✅ 完成" :
    state.status === "invalid" ? "⛔ 無效碼" :
    state.status === "paused" ? "⏸️ 持續限流，已暫停" : "⏳ 待續跑";
  console.log(`${status}：成功 ${successful}，已兌換 ${already}，失敗 ${failed}，待處理 ${remaining.length}`);
  if (state.status !== "pending" || summary.stoppedEarly) {
    await sendDiscord(`🎁 兌換碼 \`${code}\` ${status}\n成功：${successful}，已兌換：${already}，失敗：${failed}，待處理：${remaining.length}`, process.env.DISCORD_WEBHOOK || process.env.DISCORD_WEBHOOK_URL);
  }
}

main().catch(error => {
  console.error(`兌換任務失敗: ${error.message}`);
  process.exitCode = 1;
});
