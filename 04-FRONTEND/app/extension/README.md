# Timberloop Focus Guard

Load this folder as an unpacked extension in a Chromium browser (`chrome://extensions` → Developer mode → Load unpacked). Open Timberloop once after installing it. The extension reads the website rules and session state that Timberloop stores in that browser profile, then applies those rules to top-level page navigations in other tabs.

The app tab must remain open for session-only rules to stay current. If the app is closed while a session is marked active, the last stored state can remain active until Timberloop is opened again. This extension redirects pages after navigation begins; it is not a network firewall and does not control other browser profiles or devices. The browser user can disable or remove the extension.
