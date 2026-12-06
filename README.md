# Physics-Agent-Junior

初中物理智慧教学与探究平台。纯静态前端项目，内置教学素材与本地交互，无需后端服务或 API Key。

首页从金色银杏叶种子展开粒子动画，展示银杏树、银杏叶、九主题环和五角星，随后自动进入教案生成工作台。可暂停或跳过开场。工作台的五个模块共享固定顶部导航和固定位置的子导航。

| 模块 | 入口 | 功能 |
| --- | --- | --- |
| 首页与开场动画 | `index.html` | 粒子动画、主题环、模块入口 |
| 教案生成 | `platform.html` | 92 节课时、十环节教案、本地素材、成绩导入与导出 |
| 理论与建模 | `theory-module.html` | 课程、问题、能力、思政四种图谱，星云、树状、网络三种视图 |
| 实验与数据 | `experiment-module.html` | 基础仿真、可视化实验室、物理图像、数据工作台、资源目录 |
| 科学史话 | `history-module.html` | 物理学家时间轴、人物筛选与详情、本地时光对话 |
| 智能问学 | `learning-module.html` | 问小凯、概念卡、解题检查、实验探究、错题本、教师看板 |

## 本地预览

macOS 双击 `启动预览.command`，在浏览器打开 http://127.0.0.1:8765/ 。需要安装 Python 3，保持启动窗口运行。

其他系统可在项目目录运行以下命令，然后打开 http://localhost:8000/ 。

```sh
python3 -m http.server 8000
```

完整动画与图谱使用 JavaScript Modules、Worker 和同源静态资源，建议通过 HTTP 预览。双击首页 HTML 时提供本地开场降级显示。

## 发布到 GitHub Pages

1. 在 GitHub 创建名为 `Physics-Agent-Junior` 的仓库。
2. 将本目录内的文件和子目录上传或提交到仓库根目录。根目录应直接包含 `index.html`、五个模块 HTML、`assets/`、`lesson-data/` 和 `theory/`。
3. 打开仓库的 **Settings → Pages**。
4. 在 **Build and deployment → Source** 选择 **Deploy from a branch**。
5. 选择 **main** 分支和 **/ (root)**，点击 **Save**。
6. 等待 GitHub 完成发布，使用 Pages 页面显示的地址访问。常见地址形式为 `https://你的用户名.github.io/Physics-Agent-Junior/`。

项目采用相对路径，支持仓库子目录部署。根目录已包含 `.nojekyll`，发布时一起提交。首次发布无需安装 npm 依赖或执行打包命令。

发布方式参考 [GitHub Pages 官方文档](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 数据与运行方式

教案和问答使用内置素材及本地规则生成。导入的成绩表、参考资料和学习记录在浏览器端处理，部分状态保存在当前浏览器的 localStorage。更换设备、浏览器或站点地址后，原浏览器的记录不会自动迁移。

粒子渲染提供性能模式、暂停与 WebGL 降级。动画流畅度受设备性能影响。实验采用教学模型，人物资料与教学内容适合由教师结合教材复核。

## 项目目录

```text
Physics-Agent-Junior/
├── index.html
├── platform.html
├── theory-module.html
├── experiment-module.html
├── history-module.html
├── learning-module.html
├── assets/               # 动画、共享导航、问学资源与本地依赖
├── lesson-data/          # 教材目录、教案素材与生成逻辑
├── theory/               # 图谱数据、布局与交互
├── docs/                 # 早期技术方案，供查阅
├── tools/preview.py      # 本地预览
├── 启动预览.command
├── .nojekyll
└── .gitignore
```

Three.js 与 KaTeX 采用 MIT 许可证，对应许可证随 `assets/vendor/` 提供。
