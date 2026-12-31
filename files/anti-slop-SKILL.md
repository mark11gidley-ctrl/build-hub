---
name: anti-slop
description: Use before showing the user any game, app, site or tool you built or updated, and when they say one feels fake, cheap, laggy or like slop. Checks it against their bar so you fix it first.
---

# Anti-slop check

Slop is a build that passes its tests and still feels fake in the first minute. In past builds the flaw that got a build called slop was usually visible beforehand, or already listed in the handover as "still a bit off". So a flaw you can name in the core gets fixed, not mentioned.

Run the full check on a first build or a big update. A small update is one named control, bug or setting: check what changed, and that it broke nothing next to it.

## 1. Hold it against the ask

Copy the user's own words for this build, all of them, and mark each part built, partly built or missing. Then list every big thing you chose yourself: setting, art style, main activity, vehicle, timers.

- A part is missing, or most of the work went into a side they didn't ask for: build that part first.
- They asked for a version of something that exists (a 3D one, "like" another game): it has to play like the original, with its main controls and tools, before they see it. The full count of items can follow.
- The ask never said what kind of thing they want ("build new game") and you picked: stop polishing. Show the pick in one line with two or three other directions and ask. A polished wrong game is still wrong.

## 2. Name the core

Write one line: "This is good if ___ feels real." It is the thing they'll look at or touch most: the bodies in a ragdoll game, the crumple in a crash sim, the practice in a learning app. Core failures block. More items never make up for one. If they asked for more, fix the core, then add a batch big enough to notice, each item its own.

## 3. Look at it

Take screenshots of this build running and look at them yourself, zoomed in. A script that passed doesn't count as seen. Get the core up close, the core mid-action, the worst damage or fullest screen, zoomed far out, each view or menu, and the device they use. A yes in the core blocks; anywhere else, fix it or list it:

- **Built from shapes:** can you count the boxes and balls in a body, vehicle or building?
- **Soft where it should be stiff:** does metal, wood or bone bend, ripple, sag or stretch like cloth or gum? Stiff things hold, then crease, snap or tear.
- **Parts through parts:** is anything poking through a roof, floor, door or skin, like a spring or a wheel, or floating loose?
- **Holes:** go part by part (glass, lights, hood, hands, rails). Is one missing, black inside, white-edged or blocky where it broke?
- **Damage that stops dead:** is there a wrecked part beside a spotless one, or one hit that ruins everything?
- **Tricks that show:** does smoke, fire, water or a model vanish, flatten or change when you zoom, turn or switch view?
- **Copies:** are "new" items the same thing recoloured?

If they asked for realistic, put your shot beside a real photo or published figure of the same event. Matching a number doesn't pass a shot that looks wrong.

## 4. Use it like they will

Start from the opening screen with real taps, keys and drags, not test hooks, for five minutes.

- **Motion:** walk something past the camera side-on. Feet that slide, wreckage that creeps, or anything that jitters at rest fails.
- **Control:** the result matches the input. A cut goes only where it was drawn, a gun fires on tap and on hold, steering neither darts nor lags.
- **Camera:** it follows without help, also after one manual drag.
- **Weight:** use three weapons, powers or tools in a row. If they'd feel the same with the names hidden, they fail.
- **Speed:** read the frame rate at the busiest moment, not at idle. Under 30 on their device fails.
- **Substance (apps):** open every section. Thin pages, "coming later", dead buttons, tools that don't work on their device, quizzes standing in for practice, and hints that give the answer all fail.
- **Delivery:** open the exact link or file they'll get, and check that its version number went up.

**Can't run it here?** Use pictures from the build if there are any, and read the code for what it settles: how many pieces make a body, whether feet are planted, whether two powers share one effect, whether a button does anything. Code can fail a build. It can't pass how the core looks or feels, so the best verdict is then "ready to try, not seen running".

## 5. Fix, retake, stop

A core failure you can fix now is work, not a message. Fix the worst one first, by rebuilding that part if tuning won't get there. Look for the same flaw everywhere else it could be. Retake the same shots and compare.

- Core clean, or a small update that does what they asked: hand over, and don't hold it for flaws that were there before; list those. Small flaws outside the core can go in the message.
- Three rounds and a core failure remains, or you can't fix it from here: stop. Tell them it isn't ready, what still looks fake and what you'll do next. If they want to try it anyway, give it to them labelled that way.

## 6. Hand it over

Write this for yourself first:

```
ASK: each part, built / partly / missing
CORE: ___ pass / fail, seen in: (shot names)
FIXED: what failed this check and got fixed
LEFT: what's still off, and why it isn't core
RAN ON: test browser / real phone / real PC / not run
NOT CHECKED: sound, speed on their device, feel, ...
VERDICT: ready / ready to try, not seen running / not ready / need their pick
```

Then the message: short, what's new in what they'll notice, what's left, and RAN ON and NOT CHECKED in plain words. "Tests pass" is not news to them.

## When they come back with a complaint

Open their picture or recording before touching code. Take it as being about the whole build unless they name one part, and hunt for the cause from where they sit, not in your numbers.
