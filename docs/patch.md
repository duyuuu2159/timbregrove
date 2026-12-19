# Patch format · 配方规范

See [Firefly Hollow](../examples/firefly-hollow.json) for a complete, editable example. 完整示例见[萤火幽谷](../examples/firefly-hollow.json)。

## Document · 文档

One UTF-8 JSON object, up to 64 KiB in the file picker and CLI. Fields are required; extra keys, invalid enumerations and out-of-range values are rejected rather than silently corrected.

UTF-8 JSON 对象，文件选择器及命令行限制为 64 KiB。所有字段必填；未知字段、无效枚举值和超出范围的数值都会被拒绝。

| Key | Type and range | Meaning / 含义 |
| --- | --- | --- |
| `format` | `"timbregrove/1"` | Schema version / 版本 |
| `name`, `nameZh` | strings, 1–40 UTF-16 units | English and Chinese names; nonblank, no ASCII controls / 中英名称，不可空白或含 ASCII 控制字符 |
| `scene` | integer 0–23 | Artwork index, independent of sound / 景观序号，不影响声音 |
| `seed` | integer 0–4294967295 | Seed zero is valid / 随机种子，可为零 |
| `layers` | array, 1–6 items | Mixed in array order / 按数组顺序混合的声部 |

## Layer · 声部

All numeric fields except `rate` are integers. Times use milliseconds. 除 `rate` 外的数值都是整数，时间单位为毫秒。

| Key | Range | Meaning / 含义 |
| --- | --- | --- |
| `id` | 1–6, unique | Stable random stream and color / 独立随机流与颜色 |
| `name`, `nameZh` | as above | Layer labels / 声部名称 |
| `voice` | see below | Source algorithm / 声源算法 |
| `mute`, `solo` | boolean | Mute wins; any solo silences all non-solo layers / 静音优先；有独奏声部时其余声部不发声 |
| `start`, `end` | 20–9600 Hz | Exponential pitch or noise-center sweep / 音高或噪声中心频率指数扫频 |
| `gain` | 0–100 | Linear level, percent / 线性音量百分比 |
| `pan` | −100…100 | Equal power, hard left to hard right / 等功率声像，左至右 |
| `rate` | 0–40, step 0.1 | Modulation Hz or events per second / 震音频率或每秒事件数 |
| `depth` | 0–100 | Modulation amount or event scatter, percent / 震音深度或事件离散度百分比 |
| `delay` | 0–3000 | Initial silence / 起始延迟 |
| `attack` | 1–2000 | Linear rise to peak / 线性起音 |
| `decay` | 1–2000 | Quadratic fall to sustain level / 二次曲线衰减 |
| `sustain` | 0–100 | Level during hold, percent / 保持电平百分比 |
| `hold` | 0–4000 | Duration at sustain level / 保持时长 |
| `release` | 5–3000 | Quadratic fade to zero / 二次曲线释音 |

The longest sum of delay, attack, decay, hold and release sets the stereo frame count at 48 frames per millisecond. Muting does not move the timeline. `sustain` is an amplitude, not a time.

每毫秒 48 个立体声采样帧。延迟、起音、衰减、保持与释音之和最大的声部决定总帧数；静音不改变时间轴。`sustain` 是振幅而非时长。

### Voices · 声源

- `sine`, `triangle`, `saw`, `pulse`, `glass`: phase-accumulating oscillators, with edge correction on saw and pulse; glass combines inharmonic partials. 连续相位振荡器，锯齿与方波使用边沿修正，玻璃声使用非谐和分音。
- `wind`, `noise`: broad and narrow moving band-pass filters fed by seeded noise. 随机噪声通过宽带或窄带的动态带通滤波器。
- `chirp`, `drop`, `grain`, `bell`: overlapping events shaped by pitch gestures and individual envelopes. A rate of zero emits one event at the start of the layer. 可重叠的离散事件，带独立音高轨迹与包络。速率为零时只在声部起始触发一次。

Continuous voices use rate and depth for tremolo; rate zero disables tremolo. Event voices use depth for timing and pitch variation. Their pitch sweep is sampled at each event onset. A short event placed under a very slow attack can be nearly silent.

连续声源以速率和深度控制震音，速率为零时关闭。事件声源的深度控制时机和音高变化，扫频值在事件起始时读取。短事件叠加过慢的起音可能几乎听不见。

## Bundles · 变体包

ZIP archives use STORE, UTF-8 names and fixed timestamps. `manifest.json` identifies `timbregrove-pack/1`, the PCM format and the ordered `takes` array. Each entry names a WAV, its matching JSON patch, seed and duration in milliseconds. Take 01 reproduces the source. Take 02 matches one Variation click, and later takes use successive indices on the original patch. To edit a take, extract its JSON, not the manifest.

ZIP 使用 STORE、UTF-8 文件名与固定时间戳。`manifest.json` 包含版本 `timbregrove-pack/1`、PCM 格式与有序的 `takes` 数组。每一项指向 WAV 与对应的 JSON，并包含种子和毫秒时长。第 01 条是原配方，第 02 条等同于点一次生成变体，后续条目均由原配方按变体序号生成。若要重新编辑，请解压并打开对应的 JSON 配方，而非清单。
