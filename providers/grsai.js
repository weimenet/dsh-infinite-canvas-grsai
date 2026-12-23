/**
 * Grsai 中转站 · 图片与视频适配器（无限画布自定义供应商）
 *
 * 接口（国内节点 https://grsai.dakka.com.cn）：
 *   1) POST /v1/api/generate  { model, prompt, aspectRatio, resolution, duration,
 *                               images[], audios[], videos[{url}], firstFrame, lastFrame,
 *                               seed, replyType: "async" }  → { id, status }
 *   2) GET  /v1/api/result?id=<id>                        → { id, status, results: [{ url }] }
 * 图片和视频共用一个端点：图片认 model/prompt/aspectRatio/images，视频再多认
 * resolution/duration/firstFrame/lastFrame/seed。成功后 results[0].url 是公网地址。
 *
 * 参考素材：中转站只收公网 https 地址。画布里的本地资产先按 data URL 发（未验证）；
 * 若接口拒收，把设置里的「本地素材」改成 skip，先用纯文生图/文生视频跑通。
 */
module.exports = {
  id: "grsai",
  label: "Grsai 中转站",
  version: "1.12.0",
  readme:
    "Grsai（国内节点默认 https://grsai.dakka.com.cn）的 /v1/api/generate 接口，图片与视频共用。"
    + "提交走 replyType=async，再轮询 /v1/api/result?id=…；状态含 running / succeeded / failed / violation。"
    + "画布等待上限 28 分钟（图片/视频一致）；超时或手动停止后，节点会保留任务 id 与查询链接，右键节点选「取回远端结果」可继续取回（远端结果通常保留 2 小时）。"
    + "本地资产以 data URL 发送，已实测可用（参考图 4 张、本地参考视频均被接受）；要发公网链接时把「本地素材」设为 skip，改用节点上的 URL 输入框。"
    + "内置模型：视频 wan-3.0 / happywan / agnes-video-2.5 / minimax-h3；图片 gpt-image-2.6 / nano-banana-3。"
    + "分辨率由「分辨率发送」决定（默认 lower：480p/720p/768p/1080p/2k）。"
    + "各模型合法分辨率与时长上限按价目卡声明：wan 480p/720p/1080p≤30s，happywan≤45s，"
    + "agnes 720p/1080p/2k≤12s，minimax 480p/768p/1080p≤15s（1080p 限 10s）；"
    + "图片发送 imageSize：gpt-image-2.6 仅 1K，nano-banana-3 支持 1K/2K/4K。",
  fields: [
    {
      key: "baseUrl",
      label: "基础地址",
      type: "text",
      required: true,
      default: "https://grsai.dakka.com.cn",
      placeholder: "https://grsai.dakka.com.cn",
      help: "国内节点 https://grsai.dakka.com.cn；全球节点 https://grsaiapi.com。不要带尾斜杠。",
    },
    {
      key: "apiKey",
      label: "API Key",
      type: "password",
      required: true,
      placeholder: "sk-…",
      help: "与模型设置里 Grsai 用的是同一个 Key；只存在本机。",
    },
    {
      key: "localAssets",
      label: "本地素材",
      type: "select",
      default: "dataurl",
      options: ["dataurl", "skip"],
      help: "dataurl = 把画布里的本地图/音频编码成 data URL 直接发（待验证）；skip = 只发公网 URL，本地素材一律忽略。",
    },
    {
      key: "resolutionMode",
      label: "分辨率发送",
      type: "select",
      default: "lower",
      options: ["lower", "upper", "omit"],
      help: "omit = 不发送 resolution，由接口用默认值（最稳，节点上的清晰度选择暂不生效）；lower = 发小写 720p；upper = 发大写 720P。要指定具体值也可用扩展参数 {\"resolution\":\"1080P\"}。",
    },
    {
      key: "pollSeconds",
      label: "轮询间隔（秒）",
      type: "number",
      default: 5,
      min: 2,
      max: 30,
      help: "查询任务状态的间隔。",
    },
  ],
  models: [
    {
      id: "gpt-image-2.6",
      label: "GPT Image 2.6（1K）",
      type: "image",
      modes: ["text", "singleImage", "multiReference"],
      ratios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "21:9"],
      sizes: ["1K"],
      maxRefs: 10,
    },
    {
      id: "nano-banana-3",
      label: "Nano Banana 3（1K/2K/4K）",
      type: "image",
      modes: ["text", "singleImage", "multiReference"],
      ratios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "21:9", "1:4", "4:1", "1:8", "8:1"],
      sizes: ["1K", "2K", "4K"],
      maxRefs: 10,
    },
    {
      id: "wan-3.0",
      label: "Wan 3.0（≤30s，参考图≤10）",
      type: "video",
      modes: ["text", "singleImage", "multiReference", "startEnd"],
      ratios: ["16:9", "9:16", "21:9", "4:3", "1:1", "3:4"],
      resolutions: ["480P", "720P", "1080P"],
      durations: [5, 10, 15, 30],
      maxRefs: 10,
      audio: true,
    },
    {
      id: "happywan",
      label: "HappyWan（≤45s，参考图≤50）",
      type: "video",
      modes: ["text", "singleImage", "multiReference", "startEnd"],
      ratios: ["16:9", "9:16", "21:9", "4:3", "1:1", "3:4"],
      resolutions: ["480P", "720P", "1080P"],
      durations: [5, 10, 15, 30, 45],
      maxRefs: 50,
      audio: true,
    },
    {
      id: "agnes-video-2.5",
      label: "Agnes Video 2.5（≤12s，参考图≤5）",
      type: "video",
      modes: ["text", "singleImage", "multiReference", "startEnd"],
      ratios: ["16:9", "9:16", "21:9", "4:3", "1:1", "3:4"],
      resolutions: ["720P", "1080P", "2K"],
      durations: [5, 10, 12],
      maxRefs: 5,
      audio: true,
    },
    {
      id: "minimax-h3",
      label: "MiniMax H3（≤15s，仅竖/横屏）",
      type: "video",
      modes: ["text", "singleImage", "multiReference", "startEnd"],
      ratios: ["16:9", "9:16"],
      resolutions: ["480P", "768P", "1080P"],
      durations: [5, 10, 15],
      maxRefs: 9,
      audio: true,
    },
  ],

  async generateImage(ctx, req) {
    return runJob(ctx, req, "image");
  },

  async generateVideo(ctx, req) {
    return runJob(ctx, req, "video");
  },
};

/**
 * 各模型的口径差异（文档实测口径）：
 *  - minimax-h3 的 aspectRatio 只认 portrait / landscape；
 *  - 其余模型用 16:9 这种比例串；
 *  - 参考图上限：wan 10、happywan 50、agnes 5、minimax 9、图片 10；
 *  - 时长上限：wan 30s、happywan 45s、agnes 12s、minimax 15s。
 */
const MODEL_SPECS = {
  "wan-3.0": { maxRefs: 10, maxDuration: 30, ratioStyle: "colon", resolutions: ["480P", "720P", "1080P"] },
  "happywan": { maxRefs: 50, maxDuration: 45, ratioStyle: "colon", resolutions: ["480P", "720P", "1080P"] },
  "agnes-video-2.5": { maxRefs: 5, maxDuration: 12, ratioStyle: "colon", resolutions: ["720P", "1080P", "2K"] },
  "minimax-h3": { maxRefs: 9, maxDuration: 15, ratioStyle: "word", resolutions: ["480P", "768P", "1080P"] },
  "gpt-image-2.6": { maxRefs: 10, ratioStyle: "colon", sizes: ["1K"] },
  "nano-banana-3": { maxRefs: 10, ratioStyle: "colon", sizes: ["1K", "2K", "4K"] },
};

/** 把不在枚举里的值收窄到最近的合法值（切模型后残留的旧分辨率会落到这里）。 */
function clampTo(value, allowed) {
  const v = String(value || "").trim().toUpperCase();
  if (!Array.isArray(allowed) || !allowed.length) return v;
  if (allowed.includes(v)) return v;
  const num = (x) => Number(String(x).replace(/[^0-9.]/g, "")) || 0;
  return allowed.reduce((best, cur) => (Math.abs(num(cur) - num(v)) < Math.abs(num(best) - num(v)) ? cur : best), allowed[0]);
}

/** 比例串 → minimax 的 portrait / landscape。 */
function ratioForWord(ratio) {
  const r = String(ratio || "16:9");
  if (r === "16:9" || r === "4:3" || r === "3:2" || r === "21:9" || r === "2:1") return "landscape";
  if (r === "9:16" || r === "3:4" || r === "2:3" || r === "4:5" || r === "1:2") return "portrait";
  throw new Error("该模型只支持竖屏或横屏，不支持比例 " + r);
}

/** 图片与视频共用的提交流程：组请求体 → 提交 → 轮询 → 返回媒体。 */
async function runJob(ctx, req, kind) {
  const cfg = ctx.config || {};
  const base = String(cfg.baseUrl || "").trim().replace(/\/+$/, "");
  const key = String(cfg.apiKey || "").trim();
  if (!base) throw new Error("未配置基础地址（设置 → 自定义适配器 → Grsai 中转站）");
  if (!key) throw new Error("未配置 API Key");
  const prompt = String(req.prompt || "").trim();
  // 手动取回：只查已有任务，不再提交（画布在超时/停止后把任务 id 存在节点上）
  const resumeId = String((req && (req.resumeTaskId || (req.extra && req.extra.resumeTaskId))) || "").trim();
  const resumeQueryUrl = String((req && (req.resumeTaskQueryUrl || (req.extra && req.extra.resumeTaskQueryUrl))) || "").trim();
  if (!prompt && !resumeId) throw new Error("提示词为空，未提交");

  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + key };
  const assetMode = String(cfg.localAssets || "dataurl");
  const requestTimeout = (ms) => {
    try { return AbortSignal.timeout(ms); } catch { throw new Error("当前宿主不支持 AbortSignal.timeout"); }
  };
  const isVideo = kind === "video";
  const mediaType = isVideo ? "video" : "image";
  const spec = MODEL_SPECS[String(req.model || "")] || {};

  /** 本地资产 → data URL；接口不认时由 localAssets=skip 整体关掉。 */
  const localUrl = async (assetId) => {
    if (assetMode === "skip" || !assetId) return null;
    const a = await ctx.asset(String(assetId));
    if (!a || !a.data) return null;
    let b64 = "";
    if (Buffer.isBuffer(a.data)) b64 = a.data.toString("base64");
    else if (ArrayBuffer.isView(a.data)) b64 = Buffer.from(a.data.buffer, a.data.byteOffset, a.data.byteLength).toString("base64");
    else return null;
    if (!b64) return null;
    return "data:" + (a.mimeType || "application/octet-stream") + ";base64," + b64;
  };

  const images = [];
  for (const ref of (Array.isArray(req.refs) ? req.refs : []).slice(0, Number(spec.maxRefs) || 4)) {
    const u = await localUrl(ref && ref.assetId);
    if (u) images.push(u);
  }

  const body = {
    model: String(req.model || ""),
    prompt,
    aspectRatio: spec.ratioStyle === "word" ? ratioForWord(req.ratio) : String(req.ratio || "16:9"),
    replyType: "async",
  };
  if (images.length) body.images = images;
  // imageSize 只在 nano-banana 的文档里出现；gpt-image 系用 aspectRatio 表达尺寸
  if (!isVideo && req.size && String(req.model || "").startsWith("nano-banana")) {
    const size = clampTo(req.size, spec.sizes || ["1K", "2K", "4K"]);
    if (size === "1K" || size === "2K" || size === "4K") body.imageSize = size;
  }

  if (isVideo) {
    const resMode = String(cfg.resolutionMode || "omit");
    const resRaw = String(req.resolution || "").trim();
    if (resMode !== "omit" && resRaw) {
      const res = clampTo(resRaw, spec.resolutions || ["480P", "720P", "1080P"]);
      body.resolution = resMode === "upper" ? res.toUpperCase() : res.toLowerCase();
    }
    const wantDuration = Math.max(1, Math.round(Number(req.duration) || 5));
    body.duration = spec.maxDuration ? Math.min(wantDuration, Number(spec.maxDuration)) : wantDuration;
    const audios = [];
    for (const ref of (Array.isArray(req.audioRefs) ? req.audioRefs : []).slice(0, 3)) {
      const u = await localUrl(ref && ref.assetId);
      if (u) audios.push(u);
    }
    const videos = [];
    for (const ref of (Array.isArray(req.videoRefs) ? req.videoRefs : []).slice(0, 2)) {
      if (ref && ref.url) videos.push({ url: String(ref.url) });
      else {
        const u = await localUrl(ref && ref.assetId);
        if (u) videos.push({ url: u });
      }
    }
    if (audios.length) body.audios = audios;
    if (videos.length) body.videos = videos;
    const frameUrl = (frame) => {
      if (assetMode === "skip") return null; // 本地素材一律不发
      if (!frame || !frame.data) return null;
      const data = String(frame.data).replace(/^data:[^;]+;base64,/, "");
      if (!data) return null;
      return "data:" + (frame.mimeType || "image/png") + ";base64," + data;
    };
    const firstFrame = frameUrl(req.firstFrame);
    const lastFrame = frameUrl(req.lastFrame);
    if (firstFrame) body.firstFrame = firstFrame;
    if (lastFrame) body.lastFrame = lastFrame;
  }
  // 节点/供应商扩展参数：只放行接口字段，核心字段不让覆盖
  const extra = req.extra && typeof req.extra === "object" ? req.extra : {};
  for (const k of Object.keys(extra)) {
    if (k === "model" || k === "prompt" || k === "replyType" || k === "resumeTaskId" || k === "resumeTaskQueryUrl") continue;
    const v = extra[k];
    if (v === undefined || v === null || v === "") continue;
    body[k] = v;
  }

  /** 从提交响应或查询响应里取最终媒体地址（图片与视频同构）。 */
  const mediaUrlOf = (j) => {
    if (!j || typeof j !== "object") return null;
    const list = Array.isArray(j.results) ? j.results : (Array.isArray(j.data) ? j.data : []);
    for (const it of list) {
      if (typeof it === "string" && /^https?:\/\//i.test(it)) return it;
      if (it && typeof it.url === "string" && /^https?:\/\//i.test(it.url)) return it.url;
    }
    for (const k of ["url", "video_url", "videoUrl"]) {
      const v = j[k];
      if (typeof v === "string" && /^https?:\/\//i.test(v)) return v;
    }
    return null;
  };

  const readJson = async (res) => {
    const text = await res.text();
    try { return JSON.parse(text); } catch { return { __raw: text }; }
  };

  // —— 1) 提交（取回模式跳过提交，直接查已有任务）——
  let id = resumeId;
  let queryUrl = resumeQueryUrl;
  if (!id) {
    const submit = await ctx.fetch(base + "/v1/api/generate", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: requestTimeout(120000),
    });
    if (!submit.ok) {
      const detail = await ctx.errorMessage(await submit.text().catch(() => ""));
      throw new Error("提交失败 HTTP " + submit.status + "：" + (detail || "无响应体"));
    }
    const sub = await readJson(submit);
    if (sub && sub.__raw) throw new Error("提交响应不是 JSON：" + String(sub.__raw).slice(0, 200));
    id = sub && (sub.id || sub.taskId || sub.task_id);
    const done = mediaUrlOf(sub);
    if (done) return [{ mediaType, type: "url", url: done }];
    if (!id) throw new Error("提交响应里没有任务 id：" + JSON.stringify(sub).slice(0, 200));
    queryUrl = base + "/v1/api/result?id=" + encodeURIComponent(String(id));
  } else if (!queryUrl) {
    queryUrl = base + "/v1/api/result?id=" + encodeURIComponent(String(id));
  }
  id = String(id);

  // —— 2) 轮询 ——
  const pollMs = Math.max(2, Math.min(30, Number(cfg.pollSeconds) || 5)) * 1000;
  const deadline = Date.now() + 27 * 60 * 1000; // 配套 client.js 的 28 分钟窗口，留 1 分钟余量
  let lastStatus = "";
  let lastRaw = "";
  const taskError = (msg) => {
    const e = new Error(msg);
    e.taskId = id;
    e.taskQueryUrl = queryUrl;
    return e;
  };
  let skipSleepOnce = !!resumeId; // 取回时先查一次，已完成的任务不用再等一轮
  for (;;) {
    if (ctx.signal.aborted) {
      // 画布的「停止」只中断本地等待；中转站没有取消接口，远端任务会继续跑到完并计费。
      throw taskError("已停止等待。远端任务 " + id + " 可能仍在运行并计费，2 小时内可查 " + queryUrl);
    }
    if (Date.now() > deadline) {
      throw taskError(
        "任务 " + id + " 超时（27 分钟，最后一次状态：" + (lastStatus || "未知") + "）。"
        + "任务若还在跑请手动查：" + queryUrl
        + (lastRaw ? "（最后返回：" + lastRaw + "）" : ""),
      );
    }
    if (skipSleepOnce) skipSleepOnce = false;
    else {
      try {
        await ctx.sleep(pollMs);
      } catch (err) {
        if (ctx.signal.aborted) {
          throw taskError("已停止等待。远端任务 " + id + " 可能仍在运行并计费，2 小时内可查 " + queryUrl);
        }
        throw err;
      }
    }
    let res;
    try {
      res = await ctx.fetch(queryUrl, { headers, signal: requestTimeout(60000) });
    } catch {
      continue; // 查询失败不算任务失败，继续等
    }
    if (!res.ok) {
      if (res.status >= 500 || res.status === 429) continue;
      const detail = await ctx.errorMessage(await res.text().catch(() => ""));
      throw new Error("查询失败 HTTP " + res.status + "：" + (detail || "无响应体"));
    }
    const json = await readJson(res);
    lastRaw = JSON.stringify(json).slice(0, 300);
    const url = mediaUrlOf(json);
    if (url) return [{ mediaType, type: "url", url }];
    const status = String((json && json.status) || "").toLowerCase();
    lastStatus = status || lastStatus;
    if (status === "succeeded" || status === "success" || status === "completed") {
      throw new Error("任务已完成但没解析到媒体地址，原始返回：" + lastRaw);
    }
    if (status === "violation") {
      const why = (json && (json.error || json.message)) || "内容违规";
      throw new Error("生成被拒（violation）：" + String(why).slice(0, 300));
    }
    if (status === "failed" || status === "error" || status === "cancelled" || status === "canceled") {
      const why = (json && (json.error || json.message)) || status;
      throw new Error("生成失败：" + String(why).slice(0, 300));
    }
    // queued / running / pending … 继续等
  }
}
