# 隔空手势 3D 圣诞跨年照片树 (`starwish-3d-tree`)

一套纯本地离线、零外部 CDN 依赖、支持 **3D 粒子圣诞树 ⇄ 2027 跨年立体星光字阵与三维烟花** 双节切换的互动照片树技能（原生适配 **WorkBuddy** 与 **豆包工作**）。

![拾光浓绿黑金全景预览](docs/preview_hero.jpg)

## 核心特性

1. **一树双节，圣诞元旦连用**：5 种 3D 粒子形态丝滑变形——分层松枝圣诞树、满屏星空照片水晶球、空心体积浪漫爱心、**`2027`（可自定义）立体星光字阵 + 3D 烟花盛放**、圣诞花环。
2. **4 套电影级皮肤**：拾光浓绿黑金、极光冰晶蓝、粉雪星光心（树顶闪烁粉色大爱心）、2027 鎏金红火（自动伴随上升暖金星烬与烟花）。
3. **18 秒代码螺旋画树演播 + 本地八音盒**：左侧 12 行诗意代码逐字浮现，中间唯一主星拖着星尘从树底螺旋升空点亮整棵树，右侧浮现 4 句定制祝福语，自动隐藏工具栏，适合全屏录屏发朋友圈 / 视频号。
4. **电脑端零终端直开 8 种离线隔空手势**：全套 MediaPipe Hands WASM 与手部模型已完成免跨域本地封装，**直接双击 `点我直接玩_3D圣诞跨年树.html`（Chrome / Edge）即可直接开启摄像头挥手操控**，不弹黑窗、无需配置本地服务、断网流畅运行。
5. **一键导出微信手机离线单文件 HTML**：自动压缩内嵌照片与全部资源（约 1.28 MB），直接拖进微信发给伴侣、家人或朋友，断网可玩触屏旋树、拆水晶球悄悄话与 2027 烟花。

![四套双节皮肤预览](docs/preview_skins.jpg)

## 一句话快速安装

### 豆包工作 / WorkBuddy

新建对话（确认开启本地电脑权限）后直接发送：

```text
请帮我找到 GitHub 开源项目 magicjacky/starwish-3d-tree 并安装好「隔空手势3D圣诞跨年照片树」技能，装好后按默认暖冬插画先帮我生成一份带 2027 跨年模式和微信手机单文件的成品。
```

### 手动安装（Releases 压缩包）

前往本仓库右侧 **Releases** 下载 `starwish-3d-tree-skill.zip`，在 WorkBuddy 技能管理中导入即可启用。

## 命令行直跑（纯 Python 标准库，零额外依赖）

```bash
# 1. 自检离线引擎完整性
py -X utf8 scripts/build_tree.py doctor

# 2. 生成电脑 8 手势完整版 + 微信手机单文件版
py -X utf8 scripts/build_tree.py build \
  --output "./我的2027星愿圣诞树" \
  --theme "emerald" \
  --title "把回忆，藏进一树星光" \
  --subtitle "Merry Christmas & 2027 · 致最特别的你" \
  --newyear-text "2027" \
  --with-mobile

# 3. 校验零外链与完整离线打包
py -X utf8 scripts/build_tree.py verify --dir "./我的2027星愿圣诞树"
```

## 许可证

MIT License · Made by [magicjacky](https://github.com/magicjacky)（公众号：丰泽AI）
