---
name: ramble-to-plan
description: Use when the user dictates or dumps a messy idea for something to build, alone or across several messages. Turns it into a short plan in their words, with your guesses marked.
---

# Ramble to plan

They talk, you sort. The result is one short plan that they can check on a phone in about a minute, and for a big build a sheet behind it that another Claude could build from with nothing else to go on. Both say what it is, not how to code it.

**Which size?** Count what there is to sort: many wishes, vague ones ("make it way better"), changes of mind, odd words, pieces spread over messages.

- **Nothing to sort:** a fix, a tweak, a question, or a clear ask with up to three wishes. No plan. Under 80 words, say what you'll make and the one to three choices you made that they'd care about, then do it.
- **Something to sort:** the plan below.

## 1. Get the whole ramble

- Take the run, not the last message. Ideas come in pieces, and the point is often in the last one.
- Read what exists before you guess: the build they mean, its current version, and what they've complained about or asked for before.
- Two projects in one ramble get a short plan each, in one message.

## 2. Hear it right

- **Misheard words.** Say the odd word out loud beside the names of their projects, tools and games. Something that makes no sense as written is usually a name. Take the reading that fits best and show it in the plan's "Heard as" line. If none fits, put it there as unclear. Never drop it silently.
- **Cut off.** "You can buy like." is a wish with the end missing. Finish it as your pick, and say it got cut off.
- **Someone else in the room.** A sentence that fits nothing before or after it is probably not for you. Leave it out.
- **Repeats** are one wish that matters more. Keep the strongest wording.
- **Changes of mind.** The last word wins ("no wait", "actually"). What it replaced goes under Not doing. "Maybe" stays a maybe: list it once, under Not doing, as "maybe later", unless it costs next to nothing.
- **Stories.** "My friend's laptop keeps doing X, add something for that" is a build ask. The story is the test case, not a call for advice.
- **Complaints** are wishes turned round. "The people look like blocks" means bodies that pass for human, and that is the bar.

## 3. List every wish

Go through it clause by clause and write a scratch list for yourself, each wish with the exact words it came from: things, feel, limits (money, device, time, "don't"), who it's for, "like X but Y". The ones said once, in half a sentence, are the ones that get lost.

Then settle two things that go wrong most:

- **What they get at the end.** Make, build, add, create, "find or make": they want the thing. A survey of what exists, or steps to do it by hand, is the wrong result.
- **Size words are not features.** "Far bigger", "tons more", "high quality" give you a bar and leave the choice to you. Pick a few things that go deep on what they care about most. **Name them**, so there's something to cross out: "a chainsaw, a rail gun and a giant sword", not "more weapons that feel different". The same goes for "like 10 more": name the ten, in one line. If they've called it fake, weak or slop, go deeper, not wider.

## 4. Fill the gaps

Decide the small stuff yourself. Ask one question at most, and only when two readings would build different things and nothing they've said or made settles it. Name the readings and say which you'd take. No question is the normal case.

If part of it can't be done or you won't do it (a copyrighted character, a price that can't be met), say so right on that wish, with what they get instead, and mention it in your last line so they can't miss the swap: "Goku: an original fighter with his kind of energy beam, since the character isn't ours to use".

## 5. Write the plan

Leave out any part with nothing in it. Aim for 150 to 250 words. A long ramble, or one about two projects, can take 350. One line to a point, no tables.

```
**Name:** what it is, in one line, for which device. If it changes something that exists: which one, which version, where its files are. If you don't know, say what the builder has to open first.

**Good when:** the feel in their own words, in quotes, then what you'd see on screen if it's true.

**You said**
1. Each wish, the core one first. Keep their words where they carry the feel, and their numbers as they gave them ("like 10" stays "about 10").

**My picks** (change any)
- The choices they'd have an opinion on, including how you'd meet a vague wish.

**Not doing**
- What they ruled out, dropped or put off.

**First build:** the smallest version where the core is already good. The rest goes on after that.

**Done when:** two to four things anyone could check by using it. Cover the core, each hard limit, and what mustn't break.

**Heard as:** "odd words" = what you took them to mean.

Last line: the one question if there is one, or what you're starting on.
```

**The builder sheet.** Write one when the build is more than a sitting's work or another session will do it. It isn't for the chat: put it in the build's folder or in the brief, with the plan on top, and tell them in one line that the smaller choices are there. For each wish, settle what a builder would otherwise have to ask:

- how it behaves, when it happens, how often, what sets it off and what ends it, with numbers
- what happens at the edges: failing, running out, coming back later, old saves and data
- the parts of any "lots of" or "all different", by name
- what to open first, what mustn't change, and how to test each limit, on which device
- the order to build in, and where to stop and let them try it

Mark what they didn't say as **(pick)**: a line, or a heading when everything under it is yours. A guess written as a fact is how a build drifts from what they wanted.

## 6. Check it before you send

1. **Count.** Every line of the scratch list is in the plan. If you grouped some, each is still there by name.
2. **Whose idea?** Point to their words for each line under You said. No words, or you added a number, name, place or method: move that part to My picks, or mark it (pick) in the sheet.
3. **Cold read.** Take the plan and sheet as someone who never saw the chat. What are the three things you'd still have to ask? Answer them. Then look for lines that fight each other: numbers that don't add up, or a thing used before its step.
4. **Phone.** If it takes more than a minute to read, cut your picks to the ones they'd argue with, never their wishes.

## 7. After it

- They asked for a plan or an idea: stop there. They asked for the thing: send the plan and start on it, unless your question decides what gets built.
- When they correct or add, change that line, say what changed, and don't resend the rest. Fix the saved copy too.
- With their go-ahead, the plan is the agreed design. A brainstorming or plan-writing skill picks up from it, and doesn't ask again what it settles.

## Example

> ok so a timer app no like a kitchen timer but for more than one thing at once and it should yell at me, uh loud, my mom never hears hers. phone. maybe colors. actually not an app a page is fine

**Loud multi-timer:** a web page for the phone that runs several kitchen timers at once.

**Good when:** it "yells" at you: you can hear which one is done from the next room.

**You said**
1. More than one timer at once.
2. Loud, so someone who misses normal timers hears it.
3. A page, on the phone.

**My picks** (change any)
- Each timer has a name, and the alarm says it out loud until you stop it.
- One color per timer. You said maybe, and it's nearly free.

**Not doing**
- An app: you switched to a page.

**First build:** three timers at once with the loud alarm. Names and colors after.

**Done when:**
- Three timers end at different times, and each says its own name.
- It still goes off with the phone locked. If a page can't do that, I'll tell you before going on.

Starting on the alarm.
