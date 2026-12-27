# 最后一班嘉松线

<div align="center"><img alt="测试环境 Microsoft Edge" src="https://img.shields.io/badge/tested-Edge-315942"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-315942"><img alt="Three.js r169" src="https://img.shields.io/badge/Three.js-r169-bb593d"><img alt="JavaScript" src="https://img.shields.io/badge/language-JavaScript-586a73"></div>

[直接游玩](https://dev.hachile.org/games/last-bus/) / [下载离线版](https://github.com/GPDdev/last-bus-jiasong/raw/refs/heads/main/最后一班嘉松线.html) / [在 Dev 查看项目](https://dev.hachile.org/#lastbus)

![雨夜停在校园门前的嘉松线末班车](预览/01%20标题画面.jpg)

[故事](#故事) / [开始游戏](#开始游戏) / [操作](#操作) / [开发与测试](#开发与测试) / [参与贡献](#参与贡献) / [许可证](#许可证)

## 故事

23:47，你在嘉松大学门口的末班车上醒来。车里只剩你一个人，打票机却吐出一张纸，背面写着「别让 018 一个人留在这里。」

雨里有电话铃声。你得下车去接。

这是一款简体中文第一人称 3D 恐怖短篇。沿站台找到电话亭，走进第四教学楼，查清另一张车票的来历。线索和最后上车时的选择会带来三种结局。

> [!WARNING]
> 游戏包含突然出现的人影、追逐和惊吓音效，建议先调低音量。故事、学校和人物均为虚构。

## 开始游戏

用支持 WebGL 2 的新版 Edge 或 Chrome 打开[在线版](https://dev.hachile.org/games/last-bus/)。想离线玩，下载仓库根目录的 [最后一班嘉松线.html](最后一班嘉松线.html)，双击即可。画面、场景、文字和音效均在本机生成，无需安装 Node.js。对话通过文字呈现。

存档和已发现的结局保存在当前浏览器的本地存储中。在线版和离线文件各自记录进度。更换浏览器、移动文件或清除站点数据可能让存档无法读取。

## 操作

| 操作 | 键盘与鼠标 |
| --- | --- |
| 移动、奔跑 | WASD，按住 Shift 加速 |
| 环顾 | 移动鼠标，也可以拖动画面或用方向键 |
| 查看和互动 | 靠近后按 E 或空格，鼠标锁定时也可单击左键 |
| 手电 | F |
| 路线图与线索 | M 或 Tab |
| 暂停 | Esc 或 P |
| 密码锁 | 数字键输入，退格键删除，回车确认 |

触屏可横屏游玩，用左侧摇杆移动，滑动画面转向。想再看一种结局，可以在通关后选择「从上车前继续」。更多提示见[乘车须知](乘车须知.txt)。

<details>
<summary>查看车厢和雨夜站台</summary>

![嘉松线空车厢](预览/02%20末班车.jpg)
![校园前的雨夜站台](预览/03%20雨夜站台.jpg)

</details>

## 开发与测试

在仓库根目录打开终端，使用 Node.js 与 npm 构建。构建会覆盖根目录的单文件游戏，修改前请先保存源码。

```sh
cd 开发
npm install
npm run build
```

[game.js](开发/game.js) 用 Three.js 渲染场景，处理碰撞、剧情、追逐和存档，并用 Web Audio 生成音效。[build.mjs](开发/build.mjs) 用 esbuild 将脚本和 Three.js 打包，连同界面样式和许可声明写入 HTML。源码模板是 [开发/index.html](开发/index.html)，不能单独作为游戏运行。

在装有 Python 3 和 Microsoft Edge 的 Windows 上，留在上面的开发目录中运行回归测试。

```sh
python -m pip install playwright
python -X utf8 walk.py
python -X utf8 verify.py
```

[walk.py](开发/walk.py) 通过移动和碰撞逻辑走完主线。[verify.py](开发/verify.py) 使用场景检查点覆盖读档、密码错误、追逐重试和三种结局。两者使用临时浏览器配置和仅在地址附加 `?qa` 时启用的测试接口，详见[开发说明](开发/开发说明.md)。

## 参与贡献

欢迎在 [Issues](https://github.com/GPDdev/last-bus-jiasong/issues) 反馈问题。请附浏览器版本、出现问题的场景和复现步骤。涉及谜底或结局时，请在标题注明剧透。提交源码改动时请重新构建并运行上述测试。

## 许可证

项目采用 [MIT 许可证](LICENSE)。随游戏打包的 Three.js 保留[上游 MIT 许可和版权声明](开发/THREE-LICENSE.txt)。
