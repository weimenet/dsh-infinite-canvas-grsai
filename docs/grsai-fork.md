# 自用修改版说明（Grsai）

本仓库是 [NINKCH/dsh-infinite_canvas](https://github.com/NINKCH/dsh-infinite_canvas) 的个人 fork：`weimenet/dsh-infinite-canvas-grsai`，工作分支 `grsai`。基线是上游 v0.21.6（commit `e357527`，2026-12-10）。

只用于自用，不代表原作者。要官方版本请去上游。

## 改动

### 1. Grsai 自定义供应商适配器

`providers/grsai.js`（v1.12.0），接 Grsai 中转站的图片/视频接口：

- 提交：`POST /v1/api/generate`，`replyType=async`
- 轮询：`GET /v1/api/result?id=…`
- 图片与视频共用一个入口，基础地址默认 `https://grsai.dakka.com.cn`
- 本地图片/音频按 data URL 发送，参考视频也走 data URL（实测可用）
- 分辨率、时长上限、参考图上限按各模型价目卡声明

API Key 只存在本机画布设置里，仓库里没有。安装：把 `providers/grsai.js` 放到 `~/.dsh/infinite-canvas/providers/`，或通过画布设置里的「自定义适配器」安装，然后在设置里填 Key。

### 2. `client.js` 本地补丁

上游仓库直接提交构建产物 `client.js`，所以这个 fork 也直接提交改过的文件。改动有这些：

- 自定义适配器的等待上限统一为 28 分钟（上游是视频 10 分钟、图片 3 分钟）。中转站排队久，旧值会在远端还在跑时中断等待。
- 超时或手动停止后，把任务 id 和查询链接存到节点上。右键节点或点错误框里的按钮「取回远端结果」，可继续轮询并把结果写回节点。需要适配器支持 `resumeTaskId`（grsai.js 1.12.0 支持）。
- 提交前预检不再用写死的 15 秒 / 4 张参考图，改用适配器 capabilities 里的 `durations` 和 `maxRefs`。
- 切换视频模型时，把节点上不支持的分辨率收窄到新模型支持的第一档；下拉列表也只列模型支持的档位。
- 参考视频的提示在自定义适配器下改成通用文案。
- 若干提示文案调整。

### 3. 取回工具

`tools/grsai-watch.mjs`：画布已经超时或关闭时，凭任务 id 直接回查 Grsai，下载到 `./dl/`。

```bash
node tools/grsai-watch.mjs <任务id> [更多id...]
```

Key 读取顺序：环境变量 `GRSAI_API_KEY` → `~/.dsh/grsai.key`（一行，600 权限）。Key 不进仓库。

## 安装

适配器见上。替换 `client.js`：

1. 找到 DSH profile 下已安装的插件：`~/.dsh/profiles/web/node_modules/@ninkch/dsh-infinite-canvas/client.js`
2. 用本分支的 `client.js` 覆盖
3. 刷新画布页面

插件升级会覆盖 `client.js`，升级后要重新覆盖。

## 分支与同步上游

- `main`：上游镜像，保持和 `NINKCH/dsh-infinite_canvas` 一致
- `grsai`：自用修改

同步：

```bash
git fetch upstream
git checkout grsai
git merge upstream/main   # 或 rebase；client.js 是构建产物，冲突要手工核对
```

## 免责

自用 fork，非官方发布。使用 Grsai API 产生的费用与风险由自己承担。
