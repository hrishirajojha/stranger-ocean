import uuid
from datetime import datetime, timedelta, timezone

DEMO_LETTERS = [
    ("", "I think the worst part about losing someone is that the world doesn't lose them with you. Everyone else goes back to work, the shops open, the buses run. And I'm still standing in the kitchen holding their favourite mug.", "Heartbreak"),
    ("Half a street", "Today, I saw a man who walked exactly like my father. I followed him for half a street before I remembered. I didn't feel silly. I felt like I had five more seconds with him.", "Family"),
    ("Two coffees", "I still order two coffees sometimes. The waiter has stopped asking. I drink mine slowly and let the other one go cold, and somehow that's the most honest part of my week.", "Love"),
    ("", "Sometimes I miss the person I was before everything happened. She laughed louder. She trusted faster. I'm trying to find my way back to her, or maybe to someone new.", "Life"),
    ("For my parents", "I hope my parents get to see me succeed. They gave up so much so I could be here. Every late night I work, I picture my mother's face when I finally tell her it was worth it.", "Hope"),
    ("Somewhere new", "I want to start over somewhere nobody knows my name. A small town by the sea, a job at a bookshop, a window that faces the water. Is that running away, or is that finally choosing myself?", "Dreams"),
    ("To my old best friend", "We didn't fight. We just stopped calling. I still have the playlist you made me in 2014 and I still skip the third song because it makes me cry. I hope you're happy. I really do.", "Friendship"),
    ("", "I never told her I loved her. We were nineteen and I thought there would be more time. She's married now, and happy, and I'm glad. But I wanted someone, somewhere, to know it was real.", "Unspoken Words"),
    ("The apology", "I was cruel to my younger brother when we were kids. He has forgiven me, I think. I haven't forgiven myself. If you have a sibling, call them today. Tell them something kind.", "Regrets"),
    ("", "Do you ever look at the moon and wonder who else is looking at it right now? I like to think it's a kind of meeting place. Hello, stranger. I'm looking too.", "Random Thoughts"),
    ("Night shift", "I'm a nurse on night shift. At 3am the hospital is so quiet I can hear the machines breathing for people. Tonight I held a stranger's hand while she was scared. I hope someone holds mine one day.", "Life"),
    ("", "My dad says 'I'm proud of you' now that he is old. He never said it when I was young. I'm learning that people can change late, and that late is still something.", "Family"),
    ("After the divorce", "The house is so quiet. I bought a plant last week. It's the first thing I've kept alive in months, including myself, if I'm honest. But it has a new leaf this morning. So do I, maybe.", "Heartbreak"),
    ("The dream I gave up", "I wanted to be a painter. I became an accountant. Last Sunday I bought watercolours for the first time in twelve years. My hands were shaking. The painting was terrible. I was so happy.", "Dreams"),
    ("", "I moved to a new country alone. I order food in a language I barely speak and pretend I understand the replies. Some nights are lonely. But this morning the baker remembered my order.", "Hope"),
    ("To whoever reads this", "If you're reading this at the worst moment of your year: hold on. It doesn't fix itself all at once. It gets better in small, boring ways you don't notice until one day you do.", "Hope"),
    ("Grandmother's hands", "My grandmother's hands smelled of cardamom and soap. She died before I could ask her for the recipe. I've tried forty times. I'm close. I think she'd laugh at how close.", "Family"),
    ("", "I'm afraid I peaked at twenty-two. Everyone says life gets better. I'd like to see some evidence. Not unkindly. I just really want to believe it.", "Life"),
    ("The one who stayed", "Everyone left when I got sick. One friend stayed. She didn't say anything wise. She just brought soup and sat on the floor beside my bed. I didn't know love could be that quiet.", "Friendship"),
    ("", "I laugh at my own jokes before I finish telling them. My partner says it's the best part. I've decided to believe him forever.", "Love"),
    ("Unsent", "I wrote you forty-three letters after you left and sent none of them. This is the forty-fourth. I'm sending this one to the sea instead. Maybe the sea will know what to do with it.", "Unspoken Words"),
    ("", "Why do we save the nice plates for guests? I'm using them tonight, for myself, for a Tuesday. Small rebellion.", "Random Thoughts"),
    ("The job I quit", "I left a job that paid well and made me miserable. My bank account is scared. I am not. For the first time in years I wake up before my alarm.", "Regrets"),
    ("First love", "We were sixteen and shared headphones on the bus. It's been twenty years. I still can't hear that song without feeling the cold window against my forehead and her shoulder against mine.", "Love"),
]

DEMO_AUTHORS = [1407, 2841, 3196, 4520, 5073, 6218, 7365, 8802]


async def seed_demo(db):
    if await db.letters.count_documents({"is_demo": True}) > 0:
        return
    now = datetime.now(timezone.utc)
    author_ids = []
    for n in DEMO_AUTHORS:
        uid = str(uuid.uuid4())
        author_ids.append(uid)
        await db.users.insert_one({
            "id": uid, "token": f"demo-{uuid.uuid4().hex}", "stranger_number": n,
            "is_demo": True, "created_at": now.isoformat(),
            "settings": {"accept_requests": True, "allow_messages": True,
                         "notify_replies": True, "notify_messages": True, "notify_sound": True},
        })
    docs = []
    for i, (title, content, cat) in enumerate(DEMO_LETTERS):
        docs.append({
            "id": str(uuid.uuid4()), "author_id": author_ids[i % len(author_ids)],
            "title": title, "content": content, "category": cat,
            "status": "published", "is_demo": True, "report_count": 0,
            "created_at": (now - timedelta(days=i * 2 + 1, hours=i * 3)).isoformat(),
        })
    await db.letters.insert_many(docs)


MOCK_LETTERS = [
    ("Monsoon", "The first rain of the year hit the tin roof tonight and the whole street smelled like wet earth. I stood on the balcony like I was ten again. Some joys don't grow up with you.", "Random Thoughts"),
    ("", "I practised saying no in the mirror for a week. Today I said it to my manager. My voice shook, but the sky didn't fall. I think I'm going to do it again.", "Life"),
    ("To my roommate", "You leave a cup of chai outside my door every morning and never mention it. I've never thanked you. Thank you. It's the warmest part of my day.", "Friendship"),
    ("Long distance", "We fall asleep on video calls in different time zones. Last night I woke at 4am and you were still there, asleep, the screen lighting your face. I watched you breathe for a while.", "Love"),
    ("", "My mother sends me forwarded messages every morning, good morning flowers and all. I used to find it annoying. Now I save every single one.", "Family"),
    ("The exam", "I failed the exam I studied two years for. Everyone keeps saying 'next time'. I just want someone to say it's okay to be sad about this time first.", "Heartbreak"),
    ("", "I want to open a tiny café with six tables, mismatched chairs and one very lazy cat. I've already named the cat. I just need the café.", "Dreams"),
    ("What I should have said", "At your wedding, everyone gave speeches and I just smiled. I wanted to say you were the bravest person I knew in college. You still are.", "Unspoken Words"),
    ("", "I borrowed a book from a friend in 2016 and never returned it. We don't talk anymore. I've read it five times. Every time, I think about writing to her.", "Regrets"),
    ("Small win", "I cooked dinner for myself instead of ordering in. It was just rice and dal, slightly burnt. I ate it slowly by the window and felt like I was taking care of someone.", "Hope"),
    ("", "Is it strange to miss a place you've never been? I keep dreaming of a cold, quiet town with a lighthouse. Maybe it's waiting for me.", "Random Thoughts"),
    ("Dad's scooter", "My dad sold his old scooter today. He pretended it didn't matter. Then he stood at the gate and watched it go until it turned the corner.", "Family"),
    ("", "We broke up three months ago. I still reach for my phone to tell you small things, like that the street dog had puppies. I'm telling the sea instead.", "Heartbreak"),
    ("To the girl at the bus stop", "You lent me an umbrella in the rain and walked off before I could give it back. It's still by my door. I hope someone is kind to you today.", "Random Thoughts"),
    ("", "I'm thirty-four and just learned to swim. The instructor is twelve years younger than me. I don't care. Floating feels like being forgiven.", "Dreams"),
    ("Best friend", "We met when we were five and fought over a red crayon. Thirty years later, she still steals my fries. I'd give her every fry in the world.", "Friendship"),
    ("", "I keep apologising for taking up space. In meetings, in queues, in my own home. I'm writing this to remind myself: I'm allowed to be here.", "Life"),
    ("The letter I never sent my teacher", "You told me my writing mattered when I was fourteen. I became a writer. You'll never know, because I never wrote back. So: it mattered. You mattered.", "Unspoken Words"),
    ("", "I said something unkind to my sister at dinner years ago, and she still laughs it off. I still hear it. I'm calling her tomorrow to say sorry properly.", "Regrets"),
    ("Hope, in a pot", "I planted tomato seeds on my windowsill. Nothing for weeks. This morning, one tiny green loop pushed through the soil. I yelled. My neighbour yelled back. Worth it.", "Hope"),
    ("", "My grandfather and I don't share a language anymore since his memory began to fade. But we still share the evening walk, and he still holds my hand at the crossing.", "Family"),
    ("Slow love", "He reads the newspaper out loud to me every Sunday, even the boring parts. Twenty-two years. I've never once been bored.", "Love"),
    ("", "I moved cities for a job and know no one. I've started saying good morning to the security guard. He waves back now. It's a start.", "Life"),
    ("The one I let go", "You asked me to stay and I took the job abroad. I don't regret the job. I regret not saying goodbye properly at the airport.", "Regrets"),
    ("", "Sometimes I sit in my car in the office parking for ten minutes before going home, just to be quiet. Does anyone else do this?", "Random Thoughts"),
    ("To my future self", "I hope you finally wrote that book. If you didn't, it's still not too late. I believed in you before anyone else did.", "Dreams"),
    ("", "My best friend moved away and we promised to call every week. It's been three weeks. I'm calling her right after I put this bottle in the sea.", "Friendship"),
    ("Mumma's tiffin", "Even at twenty-eight, my mother packs me a tiffin when I visit, enough for three people. I eat it on the train home and cry a little every time.", "Family"),
    ("", "I don't know what I want to do with my life. Everyone seems so sure. I'm learning that 'not yet' is also an answer.", "Life"),
    ("Second chances", "I was the person who cancelled plans for years. My friends kept inviting me anyway. Last night I went. I laughed until my stomach hurt.", "Hope"),
    ("", "I fell in love with my best friend and never said it. Now he's moving away. Maybe this letter is my way of saying it out loud, somewhere.", "Unspoken Words"),
    ("Grief, slowly", "It's been a year since you passed, Nani. I finally wore your shawl today. It still smells a little like you. I wasn't sad. I was held.", "Heartbreak"),
    ("", "Do you think dogs know we love them? Mine looks at me like I hung the moon. I'm trying to become the person she thinks I am.", "Random Thoughts"),
    ("The stage", "I sang in public for the first time at an open mic. Twelve people clapped. One was the bartender. It was the best night of my year.", "Dreams"),
    ("", "I wish I had asked my father more questions while he could still answer them. If yours is still here, ask him about his first job tonight.", "Regrets"),
    ("Kindness from a stranger", "My card was declined at the pharmacy and the woman behind me paid without a word. Wherever you are, I'm paying it forward this week. Twice.", "Hope"),
    ("", "We were each other's first everything. Now we're polite strangers at reunions. I hope you know you were never just a chapter. You were a whole book.", "Love"),
    ("", "I took a train with no plan last weekend and got off wherever the sea was. I sat on the rocks for three hours. I came back lighter.", "Life"),
    ("Pen pal", "I had a pen pal in Kenya when I was twelve. We lost touch when I moved. Amani, if somehow this reaches you, I still have your letters.", "Friendship"),
    ("", "Some feelings don't have names. Tonight I felt one watching the city lights from the rooftop. Calm, and a little homesick for something I can't remember.", "Unspoken Words"),
]

MOCK_AUTHORS = [1189, 2290, 3374, 4415, 5532, 6649, 7730, 8857, 9061]


async def _mock_author(db, n, now):
    u = await db.users.find_one({"stranger_number": n, "is_demo": True}, {"_id": 0, "id": 1})
    if u:
        return u["id"]
    uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": uid, "token": f"demo-{uuid.uuid4().hex}", "stranger_number": n,
        "is_demo": True, "created_at": now.isoformat(),
        "settings": {"accept_requests": True, "allow_messages": True,
                     "notify_replies": True, "notify_messages": True, "notify_sound": True},
    })
    return uid


async def seed_mock(db):
    """Idempotent: inserts any MOCK_LETTERS not yet present (matched by content), moderated like real letters."""
    import asyncio
    import random
    from moderation import moderate
    existing = set(await db.letters.distinct("content", {"is_demo": True, "mock": True}))
    todo = [(i, t, c, cat) for i, (t, c, cat) in enumerate(MOCK_LETTERS) if c not in existing]
    if not todo:
        return 0
    now = datetime.now(timezone.utc)
    authors = [await _mock_author(db, n, now) for n in DEMO_AUTHORS + MOCK_AUTHORS]
    sem = asyncio.Semaphore(4)

    async def one(i, title, content, cat):
        async with sem:
            mod = await moderate(f"{title}\n{content}", "letter")
        if mod["action"] == "block":
            return None
        rnd = random.Random(i)
        reads = rnd.randint(3, 46)
        return {
            "id": str(uuid.uuid4()), "author_id": authors[(i * 7) % len(authors)],
            "title": title, "content": content, "category": cat,
            "status": "private" if mod["danger"] else "published", "is_demo": True, "mock": True, "report_count": 0,
            "care_flag": mod["crisis"], "heavy": mod["heavy"], "held": mod["danger"], "moderation": mod,
            "read_count": reads, "save_count": rnd.randint(0, max(1, reads // 6)),
            "created_at": (now - timedelta(days=rnd.uniform(0.2, 30))).isoformat(),
        }

    docs = [d for d in await asyncio.gather(*(one(*x) for x in todo)) if d]
    if docs:
        await db.letters.insert_many(docs)
    return len(docs)


COUNTRY_MIX = ["IN"] * 6 + ["US"] * 4 + ["GB"] * 3 + ["JP", "JP", "IT", "IT", "FR", "FR", "BR", "CA", "DE", "ES", "MX", "KE", "NG",
               "PH", "AU", "IE", "PT", "NL", "SE", "TR", "EG", "ZA", "ID", "VN", "KR", "NP", "LK", "BD", "PK", "AR", "CO", "PE",
               "GR", "MA", "NZ", "TH", "AE", "SEA", "SEA", "IS", "FJ", "CL"]


async def seed_countries(db):
    """Gives demo/mock letters a stable, realistic country mix (only where missing)."""
    async for d in db.letters.find({"is_demo": True, "country": {"$exists": False}}, {"_id": 0, "id": 1}):
        h = int(uuid.UUID(d["id"]).hex[:8], 16)
        await db.letters.update_one({"id": d["id"]}, {"$set": {"country": COUNTRY_MIX[h % len(COUNTRY_MIX)]}})
