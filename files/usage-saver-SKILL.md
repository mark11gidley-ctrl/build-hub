---
name: usage-saver
description: Use at the start of a big build, a multi-part update or a long session, and when the user mentions usage, limits or tokens. Same quality for less usage.
---

# Usage saver

Every step sends the whole conversation again. In three long past builds, 96 to 98% of all tokens were that re-reading, and everything written was 0.3%. So usage is roughly **number of steps × size of the conversation**. Shorter replies and skipped checks save almost nothing. Fewer steps and a smaller conversation do.

A small job (one fix, one setting) needs only the first section and the last.

## Fewer steps

Before each step ask: what else will I need, whatever this one shows? Send it all together, as parallel calls or one script. Split only where you must read a result to decide what comes next. Two single-call steps in a row, where the second didn't need the first one's answer, mean you've slipped: this fades in long sessions, so check yourself at the start of each update.

- **Starting:** notes, file list, searches and every file you already know you need go in one step.
- **Changing:** make all the edits you can already see, then the syntax check, the tests for that part and the build, in the same step.
- **Shipping:** the reads a publish needs (memory, live version, file list) go together, then the publish, then the check of the live version with the notes and status.
- **Bookkeeping rides along:** a status line, task card or note goes in the same step as the next piece of work, never in a step of its own.
- **Editing:** read a file before you overwrite it, and change the lines that change. A refused or retyped whole file costs twice.

## Smaller conversation

Whatever you print stays and is paid for again on every later step.

- **Logs and tests:** send full output to a file and print the failures and the totals. Open the file only when something failed.
- **Files:** search for the line, then read that range. Read a file once; after your own edit, don't read it back.
- **Searches and lists:** ask for few results first, and widen if they miss.
- **Pictures:** make a batch of changes, then one script that takes every shot. Look at one contact sheet, then full size at the core and at anything that looks off.
- **Publishing:** send only the files that changed.

## Right the first time

In one measured case, the patch release cost about 70% of the update it fixed. Before you build, write down each part of the ask and each complaint they've made about this project before, and build against that list. Where a wrong guess would mean building the wrong thing, ask one question first.

## Helpers and long chats

- **A helper** loads its own full setup before it does anything (about 134,000 tokens in one test). Use one when it keeps a pile of reading out of a long conversation, or when fresh eyes are the point. Give it everything it needs, and cap its report. Do a job of a few steps yourself.
- **A long conversation:** when an update has shipped and the next ask doesn't need this history, save the notes and say in one line that a new task would cost less. Save the notes before a long wait too, because coming back later reloads everything at full price.

## Never cut

These cost little and catch real faults:

- the full test suite, once the work is finished, and again after any later code change
- running or opening the thing you hand over, and checking its version went up. If the tool for a check isn't here, find that out with one command that looks for every option, then say the check wasn't done. Don't spend step after step building a stand-in.
- looking for the same fault everywhere else it could be
- the anti-slop check before the user sees a build. Give it the finished batch, and fix what it finds in one round where you can.
- a read or a yes that a rule asks for before you publish, send or delete
- telling the user what's untested

If they say usage doesn't matter for a job, put more into the result, and keep these habits. Never claim a saving you didn't measure.
