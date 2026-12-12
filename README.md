# 兰大二院·核磁科技师笔试冲刺

个人使用的中文医学影像技术练习 PWA，涵盖 376 中级与 206 初级师的相关复习范围。考试日期设为北京时间 2026 年 12 月 15 日。首页按北京时间切换四天安排。

## 在 iPhone 上使用

用 Safari 在线打开 HTTPS 页面。点分享菜单里的「添加到主屏幕」，再从「核磁笔试冲刺」图标打开。在首页点「下载全部离线题库」，等待显示「离线已就绪」。切换飞行模式后重开，确认能查看解析和答题。

离线资源保存在 Cache Storage，学习记录存放在同一网站和浏览器安装环境的 IndexedDB。升级题库会继续使用原题目 ID 和学习数据库。若从个人预览切换到 GitHub Pages，网址不同，先从旧页面导出备份，再在新地址导入。

在「题库管理」可把学习备份保存到 iPhone「文件」或 iCloud Drive。重新安装或清理浏览器数据后，先联网下载离线题库，再选择该文件合并恢复。导入保留同一道题较新的判定及已有收藏，重复导入同一份备份不会叠加作答次数。每次导入前在该设备保存一个快照，可用「下载导入前备份」另存。

## 部署到 GitHub Pages

1. 把源代码推送到独立的核磁刷题仓库。工作流位于 `.github/workflows/pages.yml`，目录根包含静态网页和维护脚本。
2. 在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 在 **Actions → Validate and publish GitHub Pages** 查看结果。首次可点 **Run workflow** 并选择 `main`。之后合并到 `main` 会自动校验与发布。
4. 构建从离线资源清单生成公开制品，并依据发布文件内容自动更新离线版本。部署成功后可在 **Settings → Pages → Visit site** 查看。请勿把个人资料、原始 PDF、患者资料或学习备份提交到仓库。

本地预览可在本目录运行 `python -m http.server 3000`，然后打开 `http://localhost:3000/`。Service Worker 需要 HTTPS 或 localhost。

## 核心题库

| 章节 | 题数 |
| --- | ---: |
| MRI 原理、序列、参数与伪影 | 175 |
| MRI 临床扫描、安全及增强 | 125 |
| CT、CTA 及后处理 | 75 |
| 影像解剖和诊断基础 | 50 |
| X 线、DR 及放射防护 | 50 |
| 设备、质控及医学法规 | 25 |
| 合计 | 500 |

500 道核心题包含 485 道原创模拟题和 15 道 OpenStax 公开练习改写。另有 12 份 MRI PDF 改编的 72 道补充题及 743 道个人学习记录改编题，总量为 1315 道，医院真题为 0 道。PDF 文件与页码可在专项页和答题解析中核对，页码从 PDF 第一页起计。原始 PDF、病例图像和联系人信息均未进入发布包。高频题的范围按复习重点选取。公开练习的中文改写及相关解析采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，每题链接至 OpenStax 原始章节与题号。题库的 `ref` 字段指向相应复习资料。临床技术以训练为用途，具体扫描与安全条件以器械说明、医院流程和专业人员评估为准。

题库已进行结构校验、题干与 ID 去重、答项一致性校验以及资料对照。解析包括基础原理、正确依据、错项辨析、临床实例及可用的对照和示意图。61 道计算题配有分步推导。「知识点复习」可按章节、题干或编号查阅解析，不产生答题记录。结构校验无法判定医学事实，现阶段未进行独立医学专家审稿。

## 历史提问和个人薄弱点

首页「我的历史提问」包含 H001–H240。每个编号有原理、辨析和临床三种题，可查看已练、正确率与关联 PDF。单选自动判分，简答和病例分析先看参考答案再自评。正确率取每道已完成题的最近一次结果，仍待巩固的题可集中复练。

「新增一条提问」在本机查找相近题库概念，可用候选考点的参考答案草稿，也能填写独立提问的核对结果。核对答案、解析和出处后保存为个人简答练习。新增内容和作答记录保存在设备本地。

## 追加或更新题库

- 个人增题可在「题库管理」下载模板后导入 JSON、CSV，或使用 TSV 格式的 TXT。TXT 也可直接保存为 JSON 数组。表格选项和错项解析以 `|` 分隔，选项答案可填 0 起的数字或 A–F。导入会保留既有 ID 和学习记录，重复题干或 ID 会被跳过。
- 内置题库存放于 `data/questions.json`，其条目使用稳定 ID。新增题目赋予新 ID，已经发布的题保持原 ID。可直接编辑 JSON，也可把新题放入相应的 `tools/` 源文件再运行 `python tools/build-bank.py`。生成脚本会按源文件重新生成 JSON。使用生成脚本维护时，请在原分组末尾追加，避免重新排序或删除旧行造成已有 ID 偏移。
- PDF 专项存放于 `data/pdf-bank.json`。如需重建该文件，可分别更新 `tools/pdf-topics.txt` 和 `tools/pdf-pages.txt`，运行 `python tools/build-pdf-bank.py`。脚本接受可选的 `--report 路径` 参数，用于导出独立逐页审核表。保留题目稳定键和原始出处。若只想在另一个设备追加题目，可以直接在旧版「题库管理」导入此 JSON。
- 历史专项存放于 `data/history-bank.json`。用 `python tools/build-history-bank.py` 从 `tools/history-topics.txt`、`tools/history-extra.txt` 和 `tools/history-evidence.txt` 重新生成。保持已发布历史编号和额外题的稳定键。交叉出处仅附经核对的 PDF 文件名与页码。
- 提交更新前运行 `node tools/validate-bank.mjs`。表中 500 道核心配额可额外用 `node tools/validate-bank.mjs --core` 校验。若新增网页资源，将相对路径加入 `offline-files.json`。GitHub Actions 的构建会自动生成新缓存版本。
- PDF 仅在当前设备提取文本，可查看页码、候选考点原文及需人工处理的页。图片扫描页需要人工复核或在设备本地 OCR。按「从这页添加改编题」可将文件名和页码带入手动编辑器，然后校对题干、选项和解析。逐页提取结果可导出文本，PDF 本体及页文本不会通过网页上传。请勿把原始 PDF 或患者资料加入仓库。

## 来源

- [人民卫生出版社 376 考试大纲](https://exam.ipmph.com/examzcms/c/2026-06-15/559447.shtml)
- [人民卫生出版社 206 考试大纲](https://exam.ipmph.com/examzcms/c/2026-06-15/559446.shtml)
- [人卫考试网公开备考指引](https://exam.ipmph.com/examzcms/c/2022-10-19/556532.shtml)
- [逐题参考资料索引](data/references.json)
- [PDF.js 第三方许可证](vendor/pdfjs/LICENSE)
