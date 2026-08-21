# 稳健锚定模式

一个面向 DeepSeek Harness 的保守型两阶段 Agent Preset，针对 DeepSeek V4 Pro
可能存在的首请求工具 Schema 敏感性。

它只保留社区 `dsh-anchored-standard` 的核心机制：首次请求使用窄工具目录，
随后恢复完整 Standard 能力；不默认引入上下文屏蔽、按需工具解锁、Compaction
重锚定或自定义无沙箱 Windows Bash。

> 社区实验表明首请求 scaffold 可能显著影响 V4 Pro 的执行轨迹，但尚无证据证明
> 它对所有模型、任务和服务端版本普遍提升。本项目不以 `We need`/`Let me` 措辞
> 作为能力保证，请以真实任务正确率为准。

## 行为

- 第一次模型请求使用 Minimal persona：`You are a helpful software engineer assistant.`
- Windows 首轮只暴露 `pwsh` 与 `read`；POSIX 首轮只暴露 `bash` 与 `read`。
- 首次持久 `tool/call` 或 `assistant/message` 后恢复当前 Standard 的完整工具目录。
- 晋升状态直接从 Session 事件日志推导，重启和恢复不会丢失。
- Compaction 后不重新锚定；子 Agent 默认跳过锚定。
- 保留 Standard 的 AGENTS.md/CLAUDE.md、Skills、权限上下文、审批和沙箱执行链。
- 不覆盖首轮输出 token 预算。
- 目标工具缺失或插件异常时 fail-open，保留完整工具目录。

## 安装

克隆仓库，将 `preset` 目录复制到 Harness 用户 preset 根目录，目录 id 使用
`anchored-conservative`。

PowerShell：

```powershell
git clone https://github.com/Delta-Water/dsh-conservative-anchor.git
$target = Join-Path $env:USERPROFILE '.dsh\.agent-presets\anchored-conservative'
if (Test-Path -LiteralPath $target) { throw "Preset already exists: $target" }
Copy-Item -Recurse -LiteralPath '.\dsh-conservative-anchor\preset' -Destination $target
```

Linux/macOS：

```sh
git clone https://github.com/Delta-Water/dsh-conservative-anchor.git
dsh_home="${DSH_HOME:-$HOME/.dsh}"
test ! -e "$dsh_home/.agent-presets/anchored-conservative"
mkdir -p "$dsh_home/.agent-presets"
cp -R dsh-conservative-anchor/preset "$dsh_home/.agent-presets/anchored-conservative"
```

完整重启 Harness，新建空白 Session，然后选择 **稳健锚定模式**。不要在已经产生
模型请求的会话中切换 preset。

## 测试

```sh
npm test
```

测试覆盖空白 Session、两种晋升信号、Compaction 后保持晋升、子 Agent 默认跳过、
工具顺序以及缺失工具时 fail-open。

## 与激进版本的区别

| 行为 | 稳健锚定模式 |
|---|---|
| 首轮窄工具目录 | 是 |
| 晋升后完整 Standard | 是 |
| 首轮屏蔽工作区指令 | 否 |
| 首轮屏蔽权限上下文 | 否 |
| Skills 改为按需搜索 | 否 |
| 工具改为按需解锁 | 否 |
| Compaction 后重锚定 | 否 |
| 自定义 Windows Bash | 否 |
| 修改 maxTokens | 否 |

## 兼容性

DeepSeek Harness 仍处于开发者预览阶段并允许破坏性变更。本 preset 包含一份 Standard
composition 快照；升级 Harness 后请与新版官方 Standard preset 对比，并重新运行测试和
一次真实挂载验证。

## 来源与许可

核心两阶段思路来自社区项目
[`xiaobright/dsh-anchored-standard`](https://github.com/xiaobright/dsh-anchored-standard)。
Preset composition 派生自
[`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness)
的 Standard preset。详见 [NOTICE](NOTICE)。项目使用 MIT License。

