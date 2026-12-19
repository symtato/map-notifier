const DefaultSettings = {
        "whitelist": {
            "206858": "Go to Tulufan then head south to the three trees.",
            "206859": "Go to Frontera then head north into the cave.",
            "206860": "Go to Bastion. Local TP to Channelworks. Jump east off the bridge.",
            "206861": "Go to Acarum. Local TP to Gloomhaunt Sentry Post",
            "206862": "Go to Pathfinder Post. Local TP to Field Base Valiance. go southwest to a floating platform staircase. Go in the cave to the blue coils."
        },
        "enabled": true,
        "notifyParty": true,
        "tips": true,
        "markers": true,
        "markerItem": 88704,
        "debug": false,
        "loginMessage": true
    }

function freshDefaults() {
    return JSON.parse(JSON.stringify(DefaultSettings));
}

// Exposed so index.js reset uses the same defaults (single source
// of truth for migrator + reset; config.json ships the same copy).
module.exports = MigrateSettings;
module.exports.DefaultSettings = DefaultSettings;

function MigrateSettings(from_ver, to_ver, settings) {
    if (from_ver === undefined) {
        // Migrate legacy config file: saved choices win, new defaults
        // fill in anything the old file did not have.
        return Object.assign(freshDefaults(), settings);
    } else if (from_ver === null) {
        // No config file exists, use default settings
        return freshDefaults();
    } else {
        if (from_ver + 1 < to_ver) {
            settings = MigrateSettings(from_ver, from_ver + 1, settings);
            return MigrateSettings(from_ver + 1, to_ver, settings);
        }

        switch (to_ver) {
            case 2:
                // v0.1.0 Ascendant test build: add debug (off) and
                // loginMessage (on) without touching the existing
                // whitelist or any saved choice.
                if (settings.debug === undefined) settings.debug = false;
                if (settings.loginMessage === undefined) settings.loginMessage = true;
                break;
        }

        return settings;
    }
}
