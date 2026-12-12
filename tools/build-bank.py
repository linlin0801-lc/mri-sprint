"""Build the static bank from the authored curriculum and supplementary items."""
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REFS = json.loads((ROOT / "data/references.json").read_text())
BANK = []
HIGH_PRIORITY = {
    "mag", "motion", "relax", "timing", "weight", "encoding", "echo", "ir",
    "contrastir", "diff", "mra", "sampling", "art1", "art2", "neuro", "abd",
    "liver", "planes", "cmr", "mapping", "safe", "implants", "zones",
    "gadolinium", "ctbase", "ctdose", "ctprotocol", "ctperf", "ctstroke",
    "ctart", "disease", "xray", "protection", "systems", "policy",
}

def add(id, chapter, topic, ref, stem, answer, explanation, memory, *,
        options=None, distractors=None, kind="A1", difficulty="中级",
        high=True, context=None, group=None, source=None, history=True):
    row = dict(id=id, chapter=int(chapter), type=kind, difficulty=difficulty,
               topic=topic, stem=stem, answer=answer, explanation=explanation, memory=memory,
               high=high, history=history, ref=ref, source=source or {
                   "label":"原创模拟题", "title":"核磁笔试冲刺 · 原创编写与复习资料对照"
               })
    if ref not in REFS:
        raise ValueError(f"{id}: unknown reference {ref}")
    if options is not None:
        row.update(options=options, distractors=distractors)
    if context:
        row["context"] = context
    if group:
        row["group"] = group
    BANK.append(row)

def choice(id, chapter, topic, ref, stem, correct, explanation, memory, wrong, **extra):
    options = [(correct, "正确"), *wrong]
    random.Random(id).shuffle(options)
    add(id, chapter, topic, ref, stem, next(i for i,x in enumerate(options) if x[0]==correct),
        explanation, memory, options=[x[0] for x in options], distractors=[x[1] for x in options], **extra)

def curriculum():
    def emit(group, entries):
        chapter, slug, topic, ref, *level = group
        for n,(answer, why, memory, stem, application) in enumerate(entries, 1):
            wrong = [(item[0], item[1]) for item in entries if item[0]!=answer]
            base=f"core-{slug}-{n:02d}"
            kind = "A2" if slug in {"neuro","msk","abd","face","ctprotocol","ctart","disease","extra-dx","policy","infection"} else "A1"
            choice(base,chapter,topic,ref,stem,answer,why,memory,wrong,kind=kind,
                   difficulty=level[0] if level else "中级",high=slug in HIGH_PRIORITY)
            if application:
                # Alternate prompts assess a practical consequence or protocol transfer.
                kind = "B1" if slug in {"mag","motion","relax","timing","encoding","echo"} else "A2"
                extra = {"context":f"共用选项组：{topic}。每小题选择最符合情境的一项。", "group":"b1-"+slug} if kind=="B1" else {}
                if kind=="B1":
                    ordered = [(item[0], item[1]) for item in entries]
                    random.Random(slug).shuffle(ordered)
                    correct = next(i for i,item in enumerate(ordered) if item[0]==answer)
                    add(base+"-apply",chapter,topic,ref,application,correct,why,memory,
                        options=[item[0] for item in ordered],
                        distractors=["正确" if i==correct else item[1] for i,item in enumerate(ordered)],
                        kind=kind,high=slug in HIGH_PRIORITY,**extra)
                else:
                    choice(base+"-apply",chapter,topic,ref,application,answer,why,memory,wrong,kind=kind,
                           high=slug in HIGH_PRIORITY,**extra)
    entries = []
    group = None
    for line in (ROOT / "tools/curriculum.txt").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            if group:
                emit(group, entries)
            group, entries = line[1:].split("|"), []
        else:
            parts=line.split("|")
            assert len(parts)==5,line
            entries.append(parts)
    if group:
        emit(group, entries)

def supplemental(path):
    """Each line supplies a stem, rationale, memory cue, and specific distractor rationales."""
    extra={}
    header=None
    for line in path.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            slug,chapter,topic,ref,kind,*attrs=line[1:].split("|")
            extra={}
            if attrs:
                extra["context"]=attrs[0]
                extra["group"]="case-"+slug
            header=slug,chapter,topic,ref,kind
            continue
        slug,chapter,topic,ref,kind=header
        suffix,stem,correct,why,memory,*wrong=line.split("|")
        fields=(slug+"-"+suffix,chapter,topic,ref,stem,correct,why,memory)
        if wrong:
            choice(*fields,[tuple(x.split("~",1)) for x in wrong],kind=kind,**extra)
        else:
            add(*fields,kind=kind,**extra)

if __name__ == "__main__":
    import runpy
    curriculum()
    supplemental(ROOT / "tools/supplemental.txt")
    runpy.run_path(str(ROOT / "tools/calculations.py"))["calculations"](choice)
    runpy.run_path(str(ROOT / "tools/public-practice.py"))["public_practice"](choice)
    (ROOT/"data/questions.json").write_text(json.dumps(BANK,ensure_ascii=False,indent=2)+"\n")
