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
debug). Turn on `/8 map debug` while testing and check the Toolbox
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

**/8 map list** | Lists the current whitelist items, ids, and tips in toolbox chat. If a name shows as Undefined, that item id does not exist on this server.

**/8 map list add [chat linked item] "Tip text goes here. Use quotes. (optional)"** | Adds an item to the whitelist with the optional tip. (default is the 5 Naslow's treasure maps)

**/8 map list remove [chat linked item]** | Removes an item from the whitelist.

**/8 map debug** | *(optional, not necessary for normal use)* Toggles verbose debug logging to the Toolbox log: hooked packet definition versions, every loot system message with parsed item id / player / whitelist hit or miss, and marker spawns. Default off. Debug logging works even while notifications are toggled off.

**/8 map loginmsg** | *(optional, not necessary for normal use)* Toggles the login state message. Default on.

Settings (including your whitelist) survive auto-updates; manually replacing
the whole folder is the one route that resets them.
