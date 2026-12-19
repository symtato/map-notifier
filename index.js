'use strict';

// map-notifier v0.1.2 — TERA Ascendant test build.
// v0.1.2: equalized loot (everyone in the party gets a copy) fires
// both the party and own loot messages for one pickup; same-item
// notices within 2 seconds are deduped to a single ping.
// v0.1.1: solo loot now shows a local notice (party C_CHAT is dropped
// with no party), and the looter name is sanitized with alternate token
// keys + own-name fallback so it never prints "undefined".
// Original mod by Maxeman (Maxeman5126/map-notifier); this fork adds
// definition-version fallback, a guarded loot parser, a login state
// message, and opt-in debug logging so one in-game test run shows
// exactly which packet definitions / system-message ids Ascendant uses.

const VERSION = '0.1.2';

module.exports = function MapNotifier(mod) {
	const MSG = new TeraMessage(mod, sendAnyVersion);
	const regexId = /#(\d*)@/;

	const defaults = {
		whitelist: {},
		enabled: true,
		notifyParty: true,
		tips: true,
		markers: true,
		markerItem: 88704,
		debug: false,
		loginMessage: true,
	};
	if (!mod.settings || typeof mod.settings !== 'object') mod.settings = {};
	for (const key of Object.keys(defaults)) {
		if (mod.settings[key] === undefined) mod.settings[key] = defaults[key];
	}
	if (!mod.settings.whitelist || typeof mod.settings.whitelist !== 'object') {
		mod.settings.whitelist = {};
	}

	let droppedItems = new Map(),
		spawnedMarkers = new Set();
	let ownName = null;      // captured at S_LOGIN, name fallback
	let trackedInParty = false; // fallback if mod.game.party is absent
	// Equalized loot fires both @379 and @679 for one pickup (one copy
	// per party member), so same-item notices inside this window are
	// one ping. Keyed by item id; different items never dedupe.
	const DEDUPE_WINDOW_MS = 2000;
	const lastNoticeAt = new Map();

	const hookedVersions = {};
	const sendVersions = {};

	function debugLog(...args) {
		if (mod.settings.debug) mod.log('[map-notifier][debug]', ...args);
	}

	function hookAnyVersion(name, preferred, callback) {
		const candidates = [...new Set([preferred, 9, 8, 7, 6, 5, 4, 3, 2, 1, 14, 13, 12, 11, 10])];
		let lastError = null;
		for (const version of candidates) {
			try {
				const handle = mod.hook(name, version, callback);
				hookedVersions[name] = version;
				debugLog(`Hooked ${name} definition v${version}`);
				return { handle, version };
			} catch (err) {
				lastError = err;
			}
		}
		debugLog(`FAILED to hook ${name} at any definition version:`, lastError && lastError.message);
		return null;
	}

	function sendAnyVersion(name, preferred, payload) {
		const first = sendVersions[name] !== undefined ? sendVersions[name] : preferred;
		const candidates = [...new Set([first, preferred, 9, 8, 7, 6, 5, 4, 3, 2, 1])];
		let lastError = null;
		for (const version of candidates) {
			try {
				mod.send(name, version, payload);
				if (sendVersions[name] !== version) {
					sendVersions[name] = version;
					debugLog(`Send ${name} works at definition v${version}`);
				}
				return version;
			} catch (err) {
				lastError = err;
			}
		}
		debugLog(`FAILED to send ${name} at any definition version:`, lastError && lastError.message);
		return null;
	}

	mod.command.add('map', {
		$none() {
			mod.settings.enabled = !mod.settings.enabled;
			mod.command.message(`Map Notifier ${mod.settings.enabled ? 'en' : 'dis'}abled.`);
		},
		party() {
			mod.settings.notifyParty = !mod.settings.notifyParty;
			mod.command.message(`Map notifications showing ${mod.settings.notifyParty ? 'in party chat' : 'locally only'}.`);
		},
		tips() {
			mod.settings.tips = !mod.settings.tips;
			mod.command.message(`Map tips now ${mod.settings.tips ? 'en' : 'dis'}abled.`);
		},
		markers() {
			if (mod.settings.markers) spawnedMarkers.clear();
			mod.settings.markers = !mod.settings.markers;
			mod.command.message(`Map markers ${mod.settings.markers ? 'en' : 'dis'}abled.`);
		},
		markerItem(id) {
			if (!id) return mod.command.message(`${id} invalid command usage consult readme for an example.`);
			const matchedId = id.match(regexId);
			if (!matchedId) return mod.command.message(`${id} is not a valid item id, consult readme for an example.`);
			const parsedId = parseInt(matchedId[1], 10);
			mod.command.message(`Changing Marker Item from ${linkItem(mod.settings.markerItem)} to ${linkItem(parsedId)}`);
			mod.settings.markerItem = parsedId;
		},
		list(action, id, tip) {
			if (!id) {
				const keys = Object.keys(mod.settings.whitelist);
				if (!keys.length) return mod.command.message('Map Notifier whitelist is empty.');
				keys.forEach(key => {
					mod.command.message(`${linkItem(Number(key))} (${key}) tip: ${mod.settings.whitelist[key]}`);
				});
			} else {
				const matchedId = id.match(regexId);
				if (!matchedId) return mod.command.message(`${id} is not a valid item id, consult readme for an example`);
				const parsedId = parseInt(matchedId[1], 10);
				if (action === 'add') {
					mod.settings.whitelist[parsedId] = tip;
					mod.command.message(`added item ${linkItem(parsedId)} to whitelist with tip ${tip}`);
				} else if (action === 'remove') {
					if (!(parsedId in mod.settings.whitelist)) {
						mod.command.message(`Item ${linkItem(parsedId)} was not found on whitelist`);
						return;
					}
					delete mod.settings.whitelist[parsedId];
					mod.command.message(`removed item ${linkItem(parsedId)} from whitelist`);
				}
			}
		},
		// Optional, not necessary for normal use: verbose Toolbox-log
		// diagnostics for checking packet definitions and loot parsing
		// on a new server build.
		debug() {
			mod.settings.debug = !mod.settings.debug;
			mod.command.message(`Map Notifier debug logging ${mod.settings.debug ? 'en' : 'dis'}abled.`);
			if (mod.settings.debug) {
				debugLog(`v${VERSION} debug on. Hooked definition versions:`, JSON.stringify(hookedVersions));
				debugLog('Settings:', JSON.stringify({
					enabled: mod.settings.enabled,
					notifyParty: mod.settings.notifyParty,
					tips: mod.settings.tips,
					markers: mod.settings.markers,
					markerItem: mod.settings.markerItem,
					whitelistIds: Object.keys(mod.settings.whitelist),
				}));
			}
		},
		// Optional, not necessary for normal use.
		loginmsg() {
			mod.settings.loginMessage = !mod.settings.loginMessage;
			mod.command.message(`Map Notifier login message ${mod.settings.loginMessage ? 'en' : 'dis'}abled.`);
		},
	});

	// Login state message, once per login. Guarded so a missing or
	// differently-versioned S_LOGIN can never kill module load.
	try {
		hookAnyVersion('S_LOGIN', 14, event => {
			ownName = sanitizeName(event && event.name) || ownName;
			trackedInParty = false;
			debugLog(`S_LOGIN ownName=${ownName}`);
			setTimeout(() => {
				if (!mod.settings.loginMessage) return;
				mod.command.message(
					`Map Notifier v${VERSION} is ${mod.settings.enabled ? 'ON' : 'OFF'} ` +
					`(party notice ${mod.settings.notifyParty ? 'on' : 'off'}, markers ${mod.settings.markers ? 'on' : 'off'}). ` +
					`"/8 map" toggles it.`);
			}, 3000);
		});
	} catch (err) {
		debugLog('S_LOGIN hook unavailable; no login state message.', err && err.message);
	}

	// Clear data if loading new zone.
	try {
		mod.hook('S_LOAD_TOPO', 'raw', () => { droppedItems.clear(); spawnedMarkers.clear(); });
		hookedVersions.S_LOAD_TOPO = 'raw';
	} catch (err) {
		debugLog('S_LOAD_TOPO raw hook failed:', err && err.message);
	}
	// Track dropped and picked up items for markers. Handlers run even
	// when notifications are off so debug sees the traffic; the
	// enabled/markers checks live inside.
	hookAnyVersion('S_SPAWN_DROPITEM', 8, e => sSpawnDropItem(e));
	hookAnyVersion('S_DESPAWN_DROPITEM', 4, e => sDespawnDropItem(e));
	// Notifications of looted items by self and party.
	hookAnyVersion('S_SYSTEM_MESSAGE', 1, e => sSystemMessage(e));
	hookAnyVersion('S_SYSTEM_MESSAGE_LOOT_ITEM', 1, e => sSystemMessageLootItem(e));
	// Party membership tracking for the solo local-echo branch.
	// Guarded: if these packets don't exist on this build, the
	// mod.game.party check in isInParty() still covers it.
	try {
		hookAnyVersion('S_PARTY_MEMBER_LIST', 7, event => {
			const members = event && event.members;
			trackedInParty = Array.isArray(members) ? members.length > 1 : true;
			debugLog(`S_PARTY_MEMBER_LIST members=${Array.isArray(members) ? members.length : '?'} inParty=${trackedInParty}`);
		});
		hookAnyVersion('S_LEAVE_PARTY', 1, () => {
			trackedInParty = false;
			debugLog('S_LEAVE_PARTY inParty=false');
		});
	} catch (err) {
		debugLog('Party tracking hooks unavailable:', err && err.message);
	}

	function isInParty() {
		try {
			if (mod.game && mod.game.party && typeof mod.game.party.inParty === 'boolean') {
				return mod.game.party.inParty;
			}
		} catch (err) { /* fall through to tracked flag */ }
		return trackedInParty;
	}

	// A name token can arrive as the literal string "undefined" on
	// Ascendant, which is truthy and slips past || fallbacks.
	function sanitizeName(value) {
		if (typeof value !== 'string') return null;
		const name = value.trim();
		if (!name || /^(undefined|null)$/i.test(name)) return null;
		return name;
	}

	function resolvePlayerName(tokens, partyLoot) {
		const keys = ['PartyPlayerName', 'PlayerName', 'Name', 'UserName', 'CharacterName', 'LooterName'];
		for (const key of keys) {
			const name = sanitizeName(tokens[key]);
			if (name) return { name, source: `token:${key}` };
		}
		debugLog('Name unresolved; token keys:', Object.keys(tokens).join(','),
			'token values:', JSON.stringify(tokens));
		const mine = sanitizeName(ownName) ||
			sanitizeName(mod.game && mod.game.me && mod.game.me.name);
		if (mine) return { name: mine, source: 'own-name-fallback' };
		return { name: partyLoot ? '(unknown party member)' : '(me)', source: 'generic-fallback' };
	}

	function sysMsgId(message) {
		if (typeof message !== 'string') return null;
		const cut = message.indexOf('\u000b');
		return cut >= 0 ? message.substring(0, cut) : message;
	}

	function sSystemMessage(event) {
		const id = sysMsgId(event && event.message);
		debugLog(`S_SYSTEM_MESSAGE id=${id}`);
		if (id === '@679') sysMessage(event.message, false);
	}
	function sSystemMessageLootItem(event) {
		const id = sysMsgId(event && event.sysmsg);
		debugLog(`S_SYSTEM_MESSAGE_LOOT_ITEM id=${id}`);
		if (id === '@379') sysMessage(event.sysmsg, true);
	}

	function sysMessage(message, partyLoot) {
		let sysMsg;
		try {
			sysMsg = mod.parseSystemMessage(message);
		} catch (err) {
			debugLog('parseSystemMessage threw:', err && err.message, 'raw:', message);
			return;
		}
		const tokens = (sysMsg && sysMsg.tokens) || {};
		const itm = tokens.ItemName;
		if (typeof itm !== 'string' || !itm) {
			debugLog('Loot message with no ItemName token. Token keys:',
				Object.keys(tokens).join(','), 'raw:', message);
			return;
		}
		let item = NaN;
		const match = itm.match(/item[:#]?(\d+)/);
		if (match) item = Number(match[1]);
		if (!Number.isFinite(item)) {
			debugLog('Could not parse item id from ItemName token:', itm, 'raw:', message);
			return;
		}
		const resolved = resolvePlayerName(tokens, partyLoot);
		const player = resolved.name;
		const hit = item in mod.settings.whitelist;
		const inParty = isInParty();
		// Party C_CHAT is dropped by the server when solo, so the
		// notice must echo locally unless actually in a party.
		const useParty = mod.settings.notifyParty && inParty;
		debugLog(`Loot parsed: item=${item} (${itemDesc(item)}) player=${player} ` +
			`nameSource=${resolved.source} source=${partyLoot ? 'party' : 'own'} ` +
			`whitelist=${hit ? 'HIT' : 'miss'} enabled=${mod.settings.enabled} ` +
			`notifyParty=${mod.settings.notifyParty} inParty=${inParty} ` +
			`branch=${useParty ? 'party' : 'local'}`);
		if (!hit || !mod.settings.enabled) return;

		const now = Date.now();
		const lastAt = lastNoticeAt.get(item);
		if (lastAt !== undefined && now - lastAt < DEDUPE_WINDOW_MS) {
			debugLog(`Duplicate loot notice suppressed: item=${item} (${itemDesc(item)}) ` +
				`source=${partyLoot ? 'party' : 'own'} ${now - lastAt}ms after first notice ` +
				`(equalized loot copy)`);
			return;
		}
		lastNoticeAt.set(item, now);
		// Keep the map from growing across a long session.
		if (lastNoticeAt.size > 64) {
			for (const [id, at] of lastNoticeAt) {
				if (now - at >= DEDUPE_WINDOW_MS) lastNoticeAt.delete(id);
			}
		}

		const itemString = `${MSG.BLU('Map Notifier: ')}${linkItem(item)}${MSG.BLU(' picked up by ')} ${MSG.clr(player, '#bf80ff')}`;
		useParty ? MSG.partyOut(itemString) : MSG.party(itemString);
		if (mod.settings.whitelist[item] == undefined || !mod.settings.tips) return;
		const tipString = `${MSG.BLU('Map Notifier Tip: ')}${MSG.BLU(mod.settings.whitelist[item])}`;
		useParty ? MSG.partyOut(tipString) : MSG.party(tipString);
	}

	function sSpawnDropItem(event) {
		if (!event) return;
		const hit = event.item in mod.settings.whitelist;
		const owners = Array.isArray(event.owners) ? event.owners : null;
		const mine = owners
			? owners.some(owner => String(owner) === String(mod.game.me.playerId))
			: false;
		debugLog(`S_SPAWN_DROPITEM item=${event.item} (${itemDesc(event.item)}) ` +
			`whitelist=${hit ? 'HIT' : 'miss'} owners=${owners ? owners.join(',') : '(no owners field)'} ` +
			`mine=${mine} enabled=${mod.settings.enabled} markers=${mod.settings.markers}`);
		if (!mod.settings.enabled || !mod.settings.markers || !hit || !mine) return;
		spawnMarker(event.gameId, event.loc);
		droppedItems.set(String(event.gameId), Object.assign({}, event, { name: itemDesc(event.item) }));
	}

	function itemDesc(s) {
		try {
			const data = mod.game.data.items.get(s);
			return data ? data.name : 'Undefined';
		} catch (err) {
			return 'Undefined';
		}
	}
	function linkItem(item) {
		return MSG.RED('<ChatLinkAction param="1#####' + item + '@-1">[' + itemDesc(item) + ']</ChatLinkAction>');
	}

	function markerGameId(gameId) {
		return (typeof gameId === 'bigint' ? gameId : BigInt(gameId)) * 10n;
	}

	function spawnMarker(gameId, loc) {
		const key = String(gameId);
		if (spawnedMarkers.has(key)) return;
		const itemLoc = { ...(loc || {}) };
		if (typeof itemLoc.z === 'number') itemLoc.z -= 100;
		const preferred = mod.majorPatchVersion >= 99 ? 9 : (hookedVersions.S_SPAWN_DROPITEM || 8);
		const sent = sendAnyVersion('S_SPAWN_DROPITEM', preferred, {
			gameId: markerGameId(gameId),
			loc: itemLoc,
			item: Number(mod.settings.markerItem),
			amount: 1,
			expiry: 0,
			owners: [],
		});
		if (sent !== null) {
			spawnedMarkers.add(key);
			debugLog(`Marker spawned for drop ${key} (marker item ${mod.settings.markerItem})`);
		}
	}

	function sDespawnDropItem(event) {
		if (!event) return;
		const key = String(event.gameId);
		if (spawnedMarkers.has(key)) despawnMarker(event.gameId);
		droppedItems.delete(key);
	}

	function despawnMarker(gameId) {
		const preferred = hookedVersions.S_DESPAWN_DROPITEM || 4;
		sendAnyVersion('S_DESPAWN_DROPITEM', preferred, {
			gameId: markerGameId(gameId),
		});
		spawnedMarkers.delete(String(gameId));
		debugLog(`Marker removed for drop ${String(gameId)}`);
	}

	this.destructor = () => {
		droppedItems.clear();
		spawnedMarkers.clear();
		mod.command.remove('map');
	};
};


class TeraMessage {
	constructor(mod, sendAnyVersion) {
		this.mod = mod;
		this.sendAnyVersion = sendAnyVersion;
	}
	clr(text, hexColor) {
		return `<font color="${hexColor}">${text}</font>`;
	}
	RED(text) {
		return `<font color="#FF0000">${text}</font>`;
	}
	BLU(text) {
		return `<font color="#56B4E9">${text}</font>`;
	}
	YEL(text) {
		return `<font color="#E69F00">${text}</font>`;
	}
	TIP(text) {
		return `<font color="#00FFFF">${text}</font>`;
	}
	GRY(text) {
		return `<font color="#A0A0A0">${text}</font>`;
	}
	PIK(text) {
		return `<font color="#FF00DC">${text}</font>`;
	}

	chat(msg) {
		this.mod.command.message(msg);
	}
	party(msg) {
		// Local-only fake party notice, shown just to yourself.
		this.sendAnyVersion('S_CHAT', this.mod.majorPatchVersion >= 108 ? 4 : 3, {
			channel: 21,
			message: msg,
		});
	}
	partyOut(msg) { // Send to party notice chat (real packet to server).
		this.sendAnyVersion('C_CHAT', 1, {
			channel: 21,
			message: msg,
		});
	}
	raids(msg) {
		this.sendAnyVersion('S_CHAT', this.mod.majorPatchVersion >= 108 ? 4 : 3, {
			channel: 25,
			message: msg,
		});
	}
	alert(msg, type) {
		this.sendAnyVersion('S_DUNGEON_EVENT_MESSAGE', 2, {
			type: type,
			chat: false,
			channel: 0,
			message: msg,
		});
	}
}
