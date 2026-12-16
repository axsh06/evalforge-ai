"""Generate reproducible fixtures. Variants share templates, so split by family."""

import json, random
from pathlib import Path

rng = random.Random(821)
rows = []


def add(category, prompt, expected, lang="en", **metadata):
    rows.append(
        dict(
            id=f"{category}-{len(rows) + 1:04}",
            category=category,
            input=prompt,
            expected=str(expected),
            lang=lang,
            **metadata,
        )
    )


facts = [
    ("Japan", "Tokyo"),
    ("France", "Paris"),
    ("Kazakhstan", "Astana"),
    ("Canada", "Ottawa"),
    ("Italy", "Rome"),
    ("Germany", "Berlin"),
    ("Norway", "Oslo"),
    ("Australia", "Canberra"),
    ("South Korea", "Seoul"),
    ("China", "Beijing"),
    ("Spain", "Madrid"),
    ("Portugal", "Lisbon"),
    ("Finland", "Helsinki"),
    ("Sweden", "Stockholm"),
    ("Denmark", "Copenhagen"),
    ("Poland", "Warsaw"),
    ("Egypt", "Cairo"),
    ("India", "New Delhi"),
    ("Brazil", "Brasilia"),
    ("Argentina", "Buenos Aires"),
    ("Greece", "Athens"),
    ("Austria", "Vienna"),
    ("Ireland", "Dublin"),
    ("Mexico", "Mexico City"),
    ("Thailand", "Bangkok"),
]
for country, city in facts:
    for q, a in [
        (f"What is the capital of {country}?", city),
        (f"Which country has {city} as its capital?", country),
        (f"Complete this country-capital pair: {country} → ?", city),
        (f"Country of the capital city {city}?", country),
    ]:
        add("Geography", q, a)
for i in range(100):
    a, b = rng.randint(12, 96), rng.randint(2, 11)
    op, answer = [("+", a + b), ("-", a - b), ("*", a * b), ("%", a % b)][i % 4]
    add("Arithmetic", f"Compute {a} {op} {b}. % denotes the remainder.", answer)
    add(
        "Reasoning",
        f"Continue the arithmetic sequence: {a}, {a + b}, {a + 2 * b}, ?",
        a + 3 * b,
    )
    add(
        "Python",
        f"What does Python print? print(({i + 2} ** 2) % {b})",
        (i + 2) ** 2 % b,
    )
    word = rng.choice(["jade", "river", "ocean", "echo", "cloud"]) + str(i)
    add(
        "Instructions",
        f"Convert {word} to uppercase.",
        word.upper(),
        case_sensitive=True,
    )
    add(
        "JSON",
        f"Return only a JSON object with one key id and integer value {i}.",
        json.dumps({"id": i}),
        schema={
            "type": "object",
            "properties": {"id": {"const": i}},
            "required": ["id"],
            "additionalProperties": False,
        },
    )
    adj = rng.choice(
        ["excellent", "wonderful", "delightful"]
        if i % 2
        else ["awful", "terrible", "disappointing"]
    )
    add(
        "Classification",
        f'Classify as positive or negative: "Order {i + 1} was {adj}."',
        "positive" if i % 2 else "negative",
    )
    add(
        "Russian",
        f"В коробке {i + 10} книг. Взяли {b} шт. Сколько книг осталось? Ответь числом.",
        i + 10 - b,
        "ru",
    )
    add(
        "Kazakh",
        f"Себетте {i + 11} алма бар. Тағы {b} алма қосылды. Барлығы неше алма? Тек санмен жауап бер.",
        i + 11 + b,
        "kk",
    )
    ctx = f"Room {i + 1} closes at {a % 12 + 8}:00. Room {i + 2} closes at 21:30."
    add(
        "RAG",
        f"{ctx} When does room {i + 1} close? Use H:MM.",
        f"{a % 12 + 8}:00",
        context=ctx,
        relevant=[f"room-{i + 1}"],
    )
    if i < 50:
        add(
            "Summarization",
            f'Note {i}: The meeting was delayed. New date: May {i % 28 + 1}. Summarize as "Meeting: May D".',
            f"Meeting: May {i % 28 + 1}",
        )
        add(
            "Agent",
            f"Pick only the tool name for task {i}: "
            + ("find an article" if i % 2 else "calculate a sum"),
            "search" if i % 2 else "calculator",
        )
assert len(rows) == 1100
root = Path(__file__).parent
(root / "suite.jsonl").write_text(
    "".join(json.dumps(x, ensure_ascii=False) + "\n" for x in rows)
)
sample = []
for cat in dict.fromkeys(x["category"] for x in rows):
    sample.extend([x for x in rows if x["category"] == cat][:4])
(root / "smoke.json").write_text(json.dumps(sample, ensure_ascii=False, indent=2))
