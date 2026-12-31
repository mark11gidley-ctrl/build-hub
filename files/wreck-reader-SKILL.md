---
name: wreck-reader
description: Use when the user sends a screenshot or recording of a game, app or page you built with few or no words. Finds what looks off, what causes it and the fix, without asking them first.
---

# Wreck reader

A picture with no words means something looks wrong to them, and they expect you to see it. The usual miss isn't failing to spot the flaw. It's spotting it, listing it third, and leading with something smaller that took a zoom to find. So see everything first, then decide what they're showing you, and only then ask why.

## 1. Gather before you look

- **Every file, newest first.** Open each picture, recording and data file that came with it, and check the build's own inbox if it can send you things. Pictures often land a minute apart from the words about them, so read their last few messages too: "feels fake" sent next to a picture is its caption.
- **Which build it shows.** Compare its time and look with your last change. A flaw you already fixed may only need a reload.
- **What was going on.** Read every number, label and gauge on screen: speed, health, mode, view, warnings. They settle what your eyes guess at, above all whether the thing is broken or brand new. Something ugly at 0 mph with every gauge fine was built ugly.

## 2. Say what you see, no reasons yet

Go through all four, in this order, and write one plain line for each thing that's off. "The roof edge is white and ragged" is seeing. "The roof welds failed" is guessing.

1. **Whole shape, at arm's length.** Shrink the picture to a thumbnail. What is it, what just happened to it, and would the real thing look like that? Does it bend, crush, stand or sit the way its material and weight would? Finish this line: "It should be ___, and it looks like it's made of ___" (clay, cloth, gum, hose, paper, a toy).
2. **Part by part.** Front, back, both sides, top, inside, underneath, ground contact, background, on-screen text. For each: missing, doubled, floating, poking through, wrong size, wrong colour, damaged with nothing near it, spotless beside a wreck. Two questions catch most of it:
   - **Could the hit, or the cause, have reached here?** In a wreck everything is damaged, so damage means little. Damage where nothing touched is a flaw.
   - **At the hit itself, did the material give way like the real one?** Steel sheet buckles into sharp creases and flat faces, then tears. Glass shatters, wood splinters, skin and rubber stretch. Smooth lumps and wads on steel are a flaw even when the damage is where it should be, and they're easy to wave past because something there had to break.
   - **What sits right behind this spot?** A box, square or edge on a surface that should be smooth is usually something from inside coming through. Name the part before you call it paint or texture.
3. **Across the stills.** For a recording or several pictures, check their order first, since a sheet can start in the middle. Then follow one thing through all of them: where it sits in the frame, which way it faces, its speed, whether it touches the ground. Track a mark on the ground too, to tell the camera moving from the thing moving. Look for what **moves and shouldn't** (a wreck still creeping, a part drifting) and what **stays and should move** (a view that never turns with the player, a wheel that never spins, a speed stuck while they hold the gas).
4. **What isn't there.** What would a real photo or a good game of this kind show here that this doesn't?

Don't excuse anything yet. "Fair at that speed" is how the real one gets dropped. If one still can't tell (mid-bounce or stuck floating?), keep it on the list with the check that would tell, below the ones you're sure of.

## 3. Pick the one they're showing you

Rank the list by these, in order:

1. **They'd notice it in one second while playing**, without zooming.
2. **It's in the core**, the thing the build is for or the thing they last complained about or asked for.
3. **It lasts**: it's in most of the pictures or stills, not one.
4. **It's big in the frame, or they aimed at it.** An odd angle, a close-up or a camera swung round is them pointing.

Then check yourself:

- **Nothing is broken in the picture?** Then it's about how it was built, or how it plays: the view, the controls, the speed, the weight. Look at the stills for that before the scenery.
- **Your top pick needed a zoom, a measurement or a paragraph?** It's a side find. Move it down.
- **The whole thing reads as the wrong material?** That's the headline, and the odd parts are examples of it. Say "the whole crane droops like wax", not "the hook is crooked".
- **Two pictures of different things?** Ask what they share. If nothing honest comes up, name the top flaw in each.
- **Two flaws neck and neck?** Name both in the first sentence, worst first. A flaw where nothing touched beats a flaw where the hit landed. Three is the most.

Keep the rest of the list. They get fixed too, after the headline.

## 4. From the flaw to the cause

Work out which layer it lives in before opening files. One question splits most of them: **is it there before anything happens?** One picture often can't say whether it came at the hit or after, so name both.

| What you see | Look first at |
|---|---|
| There from the start, on a fresh one | Shape and placement data: sizes, mount points, parts reused from another model, a rest pose that sags or folds on load |
| Appears at the hit, in the first still after it | Strength and joints: what holds that part, what stops it going through its neighbour, what decides that it tears |
| Damage far from the hit, or a part jammed somewhere impossible | The jolt of the stop: weak joints there, a tear test that fires on a one-step spike, a part with no stop or breaking point |
| Grows, creeps or shakes afterwards | What still pushes it (a held key, an engine that's still running), then what should end the motion: friction, brakes, sleep, a stretch limit |
| Soft, lumpy or gummy where it should be stiff | The material can shrink or stretch in its own plane, or the drawn surface smooths between too few points |
| Tiles, blocks, sawteeth, outlines, one part showing through another | Drawing: a mask or tear test done per patch, two skins in one place, inner parts not moving with the outer |
| Changes with the angle, zoom or view | The camera or the view's own drawing, not the thing |
| Wrong only at a crawl, a stop or full lock | A limit or a formula that breaks near zero speed, or a helper system misreading normal play |
| They keep correcting it by hand (view, steering) | The control or camera state: what switched it, and what should switch it back |

Then get to the line:

1. **Find the code or number that decides it** and read it. Work its own values through by hand for the moment in the picture. "The door tears at 2 kN and this hit puts 9 on it" is a cause. "The physics is too soft" is a restatement.
2. **It has to explain all of it**: why there, why then, why that side, and why the other parts are fine. If it leaves something out, there's a second cause or it's the wrong one.
3. **Reproduce it.** Same object, speed, settings and angle as the picture. If the build sends its state with the picture, load that. Can't reproduce it: you haven't found it yet.
4. **No code or no way to run it?** Give your best cause and mark it as a guess, with the one check that would settle it.

## 5. Fix it and prove it in the same view

- Fix the headline at its cause, then the rest of the list.
- Take the same shot again, same angle, same moment, and put it beside theirs. Go through part 2 on the new one, since a fix often uncovers the next flaw.
- Look for the same flaw on everything built the same way: the other side, the other models, the other levels.
- Before you hand it back, run the anti-slop check if you have it.

## 6. What to tell them

First reply, as soon as you've looked, in one to three sentences: the headline in words they'd use, the other clear ones, and that you're fixing them. No "what's wrong here?", no list of theories. If they were wrong-footed by something you said earlier, correct it in a line.

When a picture really can't settle it, start on your best pick anyway and add one question they can answer in a word, naming what you see: "Is it the wheel sticking out sideways?" Ask only when two headlines would lead to different work.

After the fix: what was causing it in one plain sentence, what's different now, and anything in their picture that you left or couldn't check.

If they come back with "no" or the same picture again, your headline was wrong. Go back to part 2 with their picture, not your fix.
