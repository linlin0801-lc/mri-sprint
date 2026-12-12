"""Build the published question pack and optional per-page review report.

This script consumes only editorial notes, never an original PDF, page image,
or verbatim text export.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parent.parent
STATUS = {
    "要": "可用考点",
    "慎": "有条件采用",
    "图": "图表待复核",
    "限": "受限页",
    "无": "封面、目录或其他非考点",
    "空": "空白页",
}

def read_documents():
    documents = {}
    for line in (ROOT / "tools/pdf-pages.txt").read_text().splitlines():
        if not line:
            continue
        if line.startswith("@"):
            number, title = line[1:].split("|", 1)
            document = documents[int(number)] = {"file": title, "pages": {}}
        else:
            page, decision, rationale = line.split("|", 2)
            page = int(page)
            if page != len(document["pages"]) + 1 or decision not in STATUS:
                raise ValueError(f"Invalid page record: {document['file']} / {line}")
            document["pages"][page] = (decision, rationale)
    return documents

def build_questions(documents):
    builder = runpy.run_path(str(ROOT / "tools/build-bank.py"))
    for line in (ROOT / "tools/pdf-topics.txt").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        file_id, page, chapter, slug, topic, ref, kind, stem, correct, why, method, *wrong = line.split("|")
        page = int(page)
        doc = documents[int(file_id)]
        if doc["pages"][page][0] not in {"要", "慎"}:
            raise ValueError(f"Page cannot be used for a question: {doc['file']} p.{page}")
        source = {"label":"PDF改编题", "title":"个人 MRI 阅读资料 · 原创改写", "file":doc["file"], "page":page}
        builder["choice"](f"pdf-{int(file_id):02d}-{slug}",int(chapter),topic,ref,stem,correct,why,method,
                          [tuple(x.split("~", 1)) for x in wrong],kind=kind,source=source,high=False)
    return builder["BANK"]

def write_report(path, documents, questions):
    by_file_page = Counter((q["source"]["file"],q["source"]["page"]) for q in questions)
    status = Counter(code for d in documents.values() for code, _ in d["pages"].values())
    lines = [
        "# MRI PDF 逐页核对与入库记录",
        "",
        f"共 {len(documents)} 份文件、{sum(status.values())} 个 PDF 页面，新增 {len(questions)} 道改编题。",
        "页码从 PDF 第一页按 1 起计。页内 PPT 编号仅为原材料中的交叉引用。",
        "",
        "文字层按页提取并对照页内上下文。另外目视核对了知识网络图及 12 个以图示为主的页面。其他以图示为主且缺少足够文字支撑的页列为待复核，不按图例猜测组织、参数或诊断结果。受限页、个人联系信息、原病例影像及原始文件均未写入发布版。相同考点跨文档时保留差异应用，避免把同一记忆题重复计数。",
        "",
        "| 审核结果 | 页数 |",
        "| --- | ---: |",
        *(f"| {label} | {status[code]} |" for code, label in STATUS.items()),
        "",
        "| 文件 | PDF 页数 | 改编题 |",
        "| --- | ---: | ---: |",
    ]
    for doc in documents.values():
        file = doc["file"]
        count = sum(by_file_page[file,p] for p in doc["pages"])
        lines.append(f"| {file} | {len(doc['pages'])} | {count} |")
    for doc in documents.values():
        file = doc["file"]
        lines.extend(["",f"## {file}","","| PDF 页 | 状态 | 考点或处理说明 | 入库题数 |","| ---: | --- | --- | ---: |"])
        for page, (code, notes) in doc["pages"].items():
            lines.append(f"| {page} | {STATUS[code]} | {notes} | {by_file_page[file,page]} |")
    path.write_text("\n".join(lines)+"\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    docs = read_documents()
    questions = build_questions(docs)
    metadata = [{"file":d["file"],"pages":len(d["pages"])} for d in docs.values()]
    (ROOT/"data/pdf-bank.json").write_text(
        json.dumps({"documents":metadata,"questions":questions},ensure_ascii=False,indent=2)+"\n")
    if args.report:
        write_report(args.report,docs,questions)
