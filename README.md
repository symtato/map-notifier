# map-notifier

Automatic alerts for Naslow's maps that drop in dungeons, and says who got it.

Original mod by **Maxeman** ([Maxeman5126/map-notifier](https://github.com/Maxeman5126/map-notifier)).
This fork adapts it for the TERA Ascendant server: packet definition-version
fallback, a guarded loot parser, a login state message, and opt-in debug
logging. Fixes found here are offered back upstream. No license file exists
upstream; credit stays with Maxeman.

**Status: Ascendant test build.** In-game testing confirmed the map
item ids (206858-206862), whitelist names/links, control-loot silence,
party toggle, and markers on Ascendant. v0.1.1 fixed solo loot showing
no notice (the party packet is dropped with no party, so solo loot now
echoes locally) and the looter name printing "undefined" (names are
sanitized, alternate token keys are tried, own-name fallback last);
both verified in game, with own loot naming the player from
`PartyPlayerName` on @679 and party loot from `UserName` on @379.
v0.1.2 dedupes equalized loot: when everyone in the party gets a copy,
both loot messages fire for one pickup, so same-item notices within
2 seconds now send a single ping (the suppressed copy is logged in
debug). v0.2.0 adds whitelist management in chat: `/8 map list`
prints a clickable [Remove] beside each entry (no item link needed,
for entries you no longer have) and `/8 map reset` restores the five
default maps behind a clickable [Yes]/[No] confirm; both verified in
game on Ascendant, including removing a map and resetting it back.
Typed commands remain as fallback for every button. v0.2.1 makes the
equalized dedupe smarter: equalized loot fires one of each message
source (party @379 + own @679) for one pickup, so only a cross-source
same-item notice within 1 second is suppressed. Two separate drops of
the same item looted near-instantly (same source twice) each ping with
the looter's name. Known residual edge: your own drop plus a party
member's separate drop of the same item within 1 second still looks
like equalized loot, so the second ping is suppressed. Turn on `/8 map debug` while testing and check the Toolbox
log; the `Loot parsed` line shows the branch (party/local) and where
the name came from.

# Quick start

1. Install this folder into your Toolbox `mods` folder, named exactly
   `map-notifier` (drop any `-main` suffix from a downloaded ZIP, or settings
   saves can break during auto-update).
2. Start Toolbox.
3. Launch TERA and log in. You should see a login line with the version and
   on/off state. `/8 map` toggles the mod.

Auto-update points at this fork, so new test builds arrive on Toolbox restart.
Restarting Toolbox within a few minutes of a push can hit raw-file cache lag
(new manifest beside older files); if you get a hash mismatch right after an
update, wait a few minutes and restart Toolbox again.

# Commands

**/8 map** | Toggles the module on/off (default on)

**/8 map party** | Toggles whether to send a message to the party or just yourself. (default is to tell the party)

**/8 map tips** | Toggles some map tips on/off (default on) (respects party setting above)

**/8 map markers** | Toggles the loot markers on/off for whitelisted items (default on)

**/8 map markerItem [chat linked item]** | Sets the item used for creating markers. (default is 88704, Velika Banquet Coin)

**/8 map list** | Lists the current whitelist items, ids, and tips in toolbox chat, each with a clickable **[Remove]** beside it. Clicking removes that entry and reprints the list; no item link needed. If a name shows as Undefined, that item id does not exist on this server.

**/8 map list add [chat linked item] "Tip text goes here. Use quotes. (optional)"** | Adds an item to the whitelist with the optional tip. (default is the 5 Naslow's treasure maps)

**/8 map list remove [chat linked item]** | Removes an item from the whitelist. *(fallback for the clickable [Remove] in `/8 map list`)*

**/8 map reset** | Restores the whitelist to the five default Naslow's maps, wiping custom entries. Asks first with clickable **[Yes]** / **[No]**; `/8 map reset yes` confirms and `/8 map reset no` cancels by typing. Only the whitelist resets; other settings are kept.

**/8 map debug** | *(optional, not necessary for normal use)* Toggles verbose debug logging to the Toolbox log: hooked packet definition versions, every loot system message with parsed item id / player / whitelist hit or miss, and marker spawns. Default off. Debug logging works even while notifications are toggled off.

**/8 map loginmsg** | *(optional, not necessary for normal use)* Toggles the login state message. Default on.

Settings (including your whitelist) survive auto-updates; manually replacing
the whole folder is the one route that resets them.
