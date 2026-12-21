---
name: starwish-3d-tree
display_name: "隔空手势3D圣诞跨年照片树"
display_name_en: "StarWish 3D Gesture Christmas & 2027 New Year Photo Tree"
version: "1.0.0"
license: MIT
author: "丰泽AI"
category: creative
visibility: "public"
homepage: https://github.com/magicjacky/starwish-3d-tree
description_zh: "一树双节离线生成 3D 粒子照片圣诞树与 2027 跨年烟花字阵：含 4 套电影级皮肤、18 秒代码螺旋画树演播与八音盒音乐、电脑零黑窗双击直开 8 种隔空手势，并可一键导出 1.28 MB 发微信直开的手机触屏离线单文件。"
description_en: "Generate a fully offline 3D particle photo Christmas & 2027 New Year tree with 4 cinematic themes, 18-second code-spiral showcase with music box, zero-terminal 8-gesture webcam control, and one-click mobile WeChat single-file HTML export."
examples_zh:
  - "用「隔空手势3D圣诞跨年照片树」技能，在当前目录生成一份成品，照片用我的照片文件夹，默认皮肤用拾光浓绿黑金，标题写「把回忆，藏进一树星光」，跨年立体字写「2027」，同时打包发微信的手机单文件版"
  - "用「隔空手势3D圣诞跨年照片树」技能，先用自带的 6 张暖冬跨年插画生成一份「2027 鎏金红火」皮肤成品，把跨年 3D 字阵设为 2027，演播祝福改成我们的专属祝福"
  - "把刚才生成的圣诞跨年树默认皮肤换成「粉雪星光心」，演播 4 句祝福改成新年祝福，并重新导出一份能直接发微信的手机单文件版"
examples_en:
  - "Use StarWish 3D Gesture Christmas & 2027 New Year Photo Tree to build an offline tree from my photos folder in the Emerald Gold theme with 2027 fireworks and a mobile single-file HTML export"
  - "Generate a 2027 Crimson Gold tree using the 6 built-in winter illustrations with custom 3D text 2027 and personalized showcase wishes"
  - "Switch my existing StarWish tree to the Sakura Pink Heart theme, update the 4 showcase wishes, and repack the single-file mobile HTML for sharing"
description: >
  零代码一键生成「隔空手势 3D 圣诞跨年照片树」纯本地离线成品（圣诞树 + 2027 跨年立体星光字阵与烟花双节通用）：
  内置 4 套电影级皮肤（拾光浓绿黑金 / 极光冰晶蓝 / 粉雪星光心 / 2027 鎏金红火）、5 种 3D 粒子形态（分层圣诞树 / 星空照片水晶球 / 空心体积爱心 / 2027 立体字阵烟花 / 圣诞花环）、18 秒代码螺旋画树演播与本地八音盒音乐、电脑摄像头纯本地离线 8 种隔空手势识别（断网可用），并支持一键导出可直接发微信送家人朋友的手机触屏离线单文件 HTML。
  触发词：圣诞树、3D圣诞树、手势圣诞树、照片圣诞树、跨年树、2027圣诞树、隔空手势3D圣诞跨年照片树、圣诞礼物网页、跨年倒计时礼物、手机单文件圣诞树。
---

# 隔空手势 3D 圣诞跨年照片树 Skill（starwish-3d-tree · v1.0）

本技能采用**「壳机分离」**架构，专为 **WorkBuddy**、**豆包工作** 等桌面端 AI 工具稳定复刻、极省积分、零翻车交付而设计：

- **严禁从零重写 Three.js 或 MediaPipe 手势代码**：所有经过多轮调优的 3D 粒子松枝算法（树尖防过曝、空心体积爱心、单一主星螺旋演播、2027 立体星光字阵 + 3D 烟花、透明水晶球相册、本地离线 MediaPipe 8 手势防抖识别、Web Audio 八音盒音效）已全部固化在 `<SKILL_DIR>/assets/` 引擎目录中（首次运行若本地未缓存手势模型会自动拉取并离线缓存，后续全程断网可用）。
- **你的核心职责**：直接调用 `<SKILL_DIR>/scripts/build_tree.py`（纯 Python 标准库，零 `pip install` 依赖）完成照片装入（含空文件夹兜底 / 自动裁底部水印）、皮肤与标题定制、一键生成电脑完整版 + 微信手机离线单文件礼物版。

> 命令提示：`<SKILL_DIR>` 指本 `SKILL.md` 所在目录；Windows 下优先使用 `py -X utf8` 或 `python`，macOS/Linux 使用 `python3`。

---

## 3 步标准执行流程

### Step 1：确认照片来源与定制参数（少追问、快交付）

1. **检查照片文件夹**：
   - 若用户指定了本地照片文件夹且里面有图片（`.jpg/.jpeg/.png/.webp`），直接传入 `--photos "<照片文件夹>"`；
   - 若用户明确表示「没准备照片 / 文件夹是空的」：
     - **默认极速路径**：直接省略 `--photos`，脚本会自动装入本技能内置的 **6 张风格统一、无水印暖冬与 2027 跨年电影感插画**；
     - **按需现画路径**：如果用户主动要求「帮我现画 6 张某主题插画（如猫咪/亲子/极简卡通）并去水印」，先用你的内置生图能力生成 6 张图存到临时目录，再调用 `build_tree.py build --photos "<临时图目录>" --crop-watermark` 自动裁除常见生图平台底部水印并装入水晶球！
2. **默认参数（用户未提及的项沿用默认值，不反复打断）**：
   - 默认皮肤 `--theme`：`emerald`（拾光浓绿黑金）/ `aurora`（极光冰晶蓝）/ `sakura`（粉雪星光心）/ `newyear`（2027 鎏金红火），支持直接传中文名。
   - 主标题 `--title`：默认 `把回忆，藏进一树星光`
   - 副标题 `--subtitle`：默认 `Merry Christmas & 2027 · 致最特别的你`
   - 跨年 3D 立体字阵 `--newyear-text`：默认 `2027`（可改成 `LOVE`、姓名缩写、纪念年份等）
   - 演播 4 句祝福 `--wishes`：用 `|` 分隔 4 句。

### Step 2：一键生成离线双端成品

调用 `build` 命令一次性产出「电脑 8 手势完整版」与（可选）「微信手机单文件礼物版」：

```bash
py -X utf8 "<SKILL_DIR>/scripts/build_tree.py" build \
  --output "<输出文件夹路径>" \
  --photos "<照片文件夹路径（无则省略）>" \
  --theme "emerald" \
  --title "把回忆，藏进一树星光" \
  --subtitle "Merry Christmas & 2027 · 致最特别的你" \
  --newyear-text "2027" \
  --wishes "愿这个冬天，有人为你留一盏暖灯|愿所有奔赴，都有温柔的回响|愿我们并肩走过，每一场落雪|2027 此刻，还要一起看这棵树亮起" \
  --with-mobile
```

完成后运行 `verify` 确认零外部 CDN 链接与全部本地手势模型齐全：

```bash
py -X utf8 "<SKILL_DIR>/scripts/build_tree.py" verify --dir "<输出文件夹路径>"
```

### Step 3：单独导出手机微信单文件 / 后续原地改配置

- **用户追发「帮我打包一个能发微信的手机单文件，把 4 句祝福改成……」**：
  ```bash
  py -X utf8 "<SKILL_DIR>/scripts/build_tree.py" pack-mobile \
    --dir "<已有成品文件夹>" \
    --wishes "第一句|第二句|第三句|第四句"
  ```
- **用户追发「把默认皮肤换成粉雪星光心 / 2027 鎏金红火，把立体字改成 XXX，或者换一组新照片」**：
  严禁直接改写底层 3D 渲染脚本，一律使用 `customize` 原地刷新：
  ```bash
  py -X utf8 "<SKILL_DIR>/scripts/build_tree.py" customize \
    --dir "<已有成品文件夹>" \
    --theme "sakura" \
    --newyear-text "2027" \
    --with-mobile
  ```

---

## 交付时必说清的 3 件事（用大白话告知用户）

1. **电脑端零终端直接玩 8 种隔空手势**：直接双击输出目录里的 **`点我直接玩_3D圣诞跨年树.html`**（Chrome / Edge 打开，**全程不弹任何终端黑窗，也不用配本地服务**）。进页面点右上角「开启手势」并允许摄像头权限，全部模型都在本地离线运行，断网也能玩。（如个别旧浏览器拦截离线页摄像头，再使用备用的 `备用_本地服务启动器.bat`）。
2. **微信手机礼物怎么发**：直接把目录里生成的 **`圣诞跨年星愿树_发微信手机版.html`** 通过微信发给家人、伴侣或朋友。提前说明：手机直接打开离线网页时系统浏览器会拦截摄像头，因此手机版自动采用单指旋树、点水晶球拆悄悄话、看 2027 烟花和 18 秒演播的触屏玩法；8 种隔空手势请在电脑摄像头前体验。
3. **8 个核心动作与快捷键**：握拳聚树、五指张开炸星空看水晶球、剪刀手变爱心、OK 变 `2027` 烟花字阵、左右平移旋树、金色圆环套中水晶球后捏合看悄悄话、竖大拇指换 4 套皮肤、单食指指天启停 18 秒演播；按键盘 `H` 可隐藏全部按钮纯净录屏发朋友圈。
