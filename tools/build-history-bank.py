"""Compile reviewed, numbered study topics into three separately answerable exercises."""
from collections import defaultdict
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parent.parent
BASE = runpy.run_path(str(ROOT / "tools/build-bank.py"))
PDF = runpy.run_path(str(ROOT / "tools/build-pdf-bank.py"))["read_documents"]()
LABEL = "个人学习记录改编"
PRIORITIES = {
    "SE / GRE": list(range(21,46)),
    "T1 / T2 / T2*": list(range(13,21)) + [24,29,68],
    "K 空间": list(range(46,58)) + [34,50,70,71,72,73],
    "压脂": list(range(78,93)),
    "伪影": list(range(93,109)) + [77],
    "CMR 定位": list(range(109,120)),
}
TOPIC_REFS = {
    42:"mr-fisp", 56:"mr-partial", 72:"mr-grappa", 74:"mr-varnet", 75:"recon",
    76:"mr-varnet", 77:"mr-varnet", 83:"mr-stir-contrast", 84:"mr-spair",
    **dict.fromkeys(range(85,89),"mr-dixon"),
    103:"safety", 107:"mr-magic-angle", 123:"mr-psir",
    **dict.fromkeys(range(134,140),"stroke"),
    143:"mr-tof-artifacts",
    **dict.fromkeys(range(157,165),"mre"),
    **dict.fromkeys(range(174,179),"recon"),
    165:"anatomy",166:"face-anatomy",167:"face-anatomy",
    179:"physics",180:"physics",
    **dict.fromkeys(range(193,199),"stroke"),
    207:"cinematic", 228:"contrast",229:"contrast",
    **dict.fromkeys(range(230,235),"physics"),
    **dict.fromkeys(range(235,239),"nuclear"),239:"physics",240:"dicom"
}
CHAPTER = {165:3,166:3,167:3,**dict.fromkeys(range(230,240),4),240:5}

def evidence_index():
    index=defaultdict(list)
    for line in (ROOT / "tools/history-evidence.txt").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        ids, locators = line.split("|")
        for entry in locators.split(";"):
            file_id, page = map(int,entry.split("/"))
            doc = PDF[file_id]
            if doc["pages"][page][0] not in {"要","慎"}:
                raise ValueError(f"PDF page not eligible: {entry} for topics {ids}")
            item = {"file":doc["file"],"page":page}
            for id in map(int,ids.split(",")):
                if item not in index[id]:
                    index[id].append(item)
    return index

def source_for(topic):
    return {"label":LABEL,"title":f"历史问题 {topic['id']}","relatedPdf":topic["relatedPdf"]}

def meta(row, topic, mode):
    row.update(historyId=topic["id"],historyMode=mode)

def new_topic(number, title, chapter, category, ref, evidence):
    return {"id":f"H{number:03d}","title":title,"chapter":CHAPTER.get(number,chapter),"category":category,
            "priority":[name for name, ids in PRIORITIES.items() if number in ids],
            "relatedPdf":evidence.get(number,[]),"ref":TOPIC_REFS.get(number,ref)}

def emit_main(topic, fields):
    title, principle, mistake1, mistake2, clinical, application, memory = fields
    id = topic["id"]
    key = f"{id} · {title}"
    common = (topic["chapter"],key,topic["ref"])
    wrong = [tuple(item.split("~",1)) for item in (mistake1,mistake2)]
    level = "基础" if int(id[1:]) <= 20 else "中级"
    base = "history-"+id.lower()
    details = "辨析要点。"+" ".join(reason for _,reason in wrong)
    BASE["add"](base+"-principle",*common,title,principle,details,memory,
                kind="简答",difficulty=level,source=source_for(topic),high=False)
    meta(BASE["BANK"][-1],topic,"原理题")
    prompt = f"关于「{title.rstrip('？?')}」，哪项理解正确？"
    BASE["choice"](base+"-distinguish",*common,prompt,principle,details,memory,wrong,
                   difficulty=level,source=source_for(topic),high=False)
    meta(BASE["BANK"][-1],topic,"易混淆辨析")
    BASE["add"](base+"-apply",*common,clinical,application,principle,memory,
                kind="病例分析",difficulty=level,source=source_for(topic),high=False)
    meta(BASE["BANK"][-1],topic,"临床应用")

doc, topics = {}, []
evidence=evidence_index()
for line in (ROOT / "tools/history-topics.txt").read_text().splitlines():
    if not line or line.startswith("#"):
        continue
    if line.startswith("@"):
        cat_id,name,chapter,ref=line[1:].split("|")
        doc={"id":cat_id,"name":name,"chapter":int(chapter),"ref":ref}
        continue
    number,*fields=line.split("|")
    number=int(number)
    if number!=len(topics)+1 or len(fields)!=7:
        raise ValueError(f"Invalid historical row {number}")
    topic=new_topic(number,fields[0],doc["chapter"],doc["name"],doc["ref"],evidence)
    topics.append(topic)
    emit_main(topic,fields)

if len(topics)!=240:
    raise ValueError(f"Expected exactly 240 topics, got {len(topics)}")
for line in (ROOT / "tools/history-extra.txt").read_text().splitlines():
    if not line or line.startswith("#"):
        continue
    number,slug,mode,kind,stem,correct,why,memory,*wrong = line.split("|")
    topic=topics[int(number)-1]
    id=topic["id"]
    fields=(f"history-{id.lower()}-{slug}",topic["chapter"],f"{id} · {topic['title']}",topic["ref"],stem,correct,why,memory)
    options=[tuple(x.split("~",1)) for x in wrong]
    if options:
        BASE["choice"](*fields,options,kind=kind,source=source_for(topic),high=False)
    else:
        BASE["add"](*fields,kind=kind,source=source_for(topic),high=False)
    meta(BASE["BANK"][-1],topic,mode)
(ROOT/"data/history-bank.json").write_text(json.dumps(
    {"topics":topics,"questions":BASE["BANK"]},ensure_ascii=False,indent=2)+"\n")
