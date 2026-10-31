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
