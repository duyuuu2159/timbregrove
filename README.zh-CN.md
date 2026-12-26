> **维护地址已变更。** [查看新版源码和文档](https://github.com/duyuuu2159/duyu-offline/blob/main/apps/timbregrove/README.zh-CN.md) · 本仓库保留原有版本与提交记录。

# TimbreGrove · 拟音工坊

**做出声音，也留下配方。** 这是一个离线的拟音与游戏音效编辑器。可以做松针上的脚步、继电器的咔嗒声，也可以叠出一片夜晚的森林。声音由参数合成，不依赖录音素材；每个预设都配有原创像素景观。

[English](README.md) · [配方规范](docs/patch.md) · [手机界面](docs/mobile-zh.png) · [MIT 许可](LICENSE)

![在 TimbreGrove 中编辑萤火幽谷](docs/cover.zh-CN.png)

**指定启动语言。** 音效教程可以直接从中文预设列表开始；切到英语对照音色名称，不会改变合成参数。 在浏览器地址栏给文件名加 `?lang=zh-CN`（例如 `timbregrove.html?lang=zh-CN`）或 `?lang=en`。不带参数时沿用原来的选择方式，打开后仍可切换。

## 直接开始

解压仓库后，用现代浏览器**双击打开 `index.html`**，保留旁边的 `src/` 与 `art/` 文件夹。无需安装、启动服务器、联网或注册。首次打开会跟随浏览器首选语言；在允许本地存储时会记住顶部的语言切换。手机上，声音库在侧边抽屉，项目操作在菜单中。

| 试听 | 可重新打开的配方 | 声音组成 |
| --- | --- | --- |
| [萤火幽谷 · WAV](examples/firefly-hollow.wav) | [JSON](examples/firefly-hollow.json) | 3.200 秒 · 夜风、虫鸣、零星铃声 |
| [拾取种子 · WAV](examples/seed-found.wav) | [JSON](examples/seed-found.json) | 0.708 秒 · 三个依次升高的提示音 |

1. **选音。** 自然、机械、环境、反馈四类，共 24 个预设。可按中英文名称搜索，或点心形收藏。
2. **试听。** 点击播放，在波形上点选起始位置。循环、音量与扬声器按钮只影响试听。循环会整段重播，不做无缝交叉淡化。
3. **塑形。** 最多叠加六个声部，选择声源，调整扫频、音量和声像。拖动包络节点，或直接输入精确数值。M 静音，S 独奏；声部菜单可重命名、复制和删除。
4. **变化。** 输入种子或点击“生成变体”。一次撤销可以还原整次拖动或变体；恢复按钮回到刚载入的配方。标题旁的铅笔可重命名音效。
5. **带走。** “保存配方”下载可再编辑的 JSON，“打开”可还原。导出 WAV 为 48 kHz、立体声、16 位 PCM。导出菜单还可以生成 2–12 条音效的 ZIP 包，含配对的 WAV、JSON 和清单。第一条就是当前混音。

页面获得焦点时，空格播放或停止，Ctrl/⌘ Z 撤销，加 Shift 重做；聚焦控件时保留控件原生按键。内存中保留 60 步撤销记录。**关闭前请先保存**；浏览器允许时，只有语言和收藏写入本地存储。

## 命令行

需要 Node.js 20 或以上版本，无需安装依赖。在项目根目录运行。输出文件必须是新文件，父目录须已存在。

```sh
node tools/cli.cjs list
node tools/cli.cjs render pine-footstep foot.wav --seed 42
node tools/cli.cjs patch brass-winder spring.json --variant 3
node tools/cli.cjs render spring.json spring.wav
node tools/cli.cjs pack spring.json springs.zip --count 6
```

输入可以是预设 ID 或 JSON 文件。种子范围为 0–4294967295；变体序号为 1–65535。指定种子时会先替换种子，再计算变体。音效包中的每个变体都直接来自原配方，不累积前一条的修改。同一引擎和运行环境下相同输入可重现相同字节；不同 JavaScript 实现可能存在微小浮点差异。

### 打包成独立 HTML

指定一个**尚不存在的绝对 HTML 路径**。生成文件内含样式、脚本、MIT 许可和全部 24 张景观，单独复制后也能离线使用。

```powershell
node tools/inline.cjs (Join-Path $PWD 'TimbreGrove.html')
```

在 POSIX shell 中使用 `node tools/inline.cjs "$PWD/TimbreGrove.html"`。

## 引擎与边界

11 种声源包括振荡器、非谐和玻璃泛音、扫频带通噪声，以及按事件触发的啁啾、水滴、碎响与铃音。各声部独立使用种子随机流。浏览器和命令行共用渲染器、包络和 WAV 编码器。输出经过直流抑制、末端短淡出和峰值保护，不会强制拉高安静的声音。[字段、单位与范围](docs/patch.md)。

这是**短音效设计器**，不是多轨录音软件。不支持导入录音、插件、MP3 编码或云同步。时长由最长声部决定，最长 14 秒，静音声部也计入。合成使用本机 CPU，较大的音效包会占用更多时间和内存。试听与导出需要浏览器支持 Web Audio 和文件下载。设备可能重采样，但 WAV 输出规格固定。

## 验证

```sh
npm test
python tools/check-audio.py examples/firefly-hollow.wav examples/seed-found.wav
```

Node 测试覆盖全预设渲染、波形数值、包络边界、声像、扫频、独奏与静音、确定性变体、二进制编码、ZIP 内容、非法输入、CLI 往返和单文件构建。可选的 Python 3 独立校验工具只用标准库，也可检查 ZIP，遇到静音会判定失败。

浏览器测试需要另外提供可解析的 `playwright-core` 和 Chromium 系浏览器。设置 `BROWSER_EXE` 为浏览器可执行文件，`STUDIO_PATH` 为本地 HTML 绝对路径（默认根目录的 index），`QA_OUT` 为独立的绝对输出目录。运行 `node tests/browser.cjs`，可验证离线试听、编辑、触摸操作、双语、下载和配方往返，并保留截图、音频与报告。源码版和单文件版可分别执行。

仓库已包含全部像素景观。只有重新绘制时才需要 Pillow 和 `python tools/paint.py`，使用编辑器不需要 Python。

## 许可

MIT © 2026 TimbreGrove contributors。详见 [LICENSE](LICENSE)。
