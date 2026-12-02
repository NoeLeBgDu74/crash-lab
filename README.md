# CRASH LAB

Sandbox de crash automobile réaliste dans le navigateur (three.js + Rapier).

**Jouer : https://noelebgdu74.github.io/crash-lab/**

- **Ville** réaliste : quartiers (centre, pavillons, industrie, parc, campagne), feux tricolores, carrefours à priorité à droite, chantier à circulation alternée (feu de chantier avec compte à rebours)
- **PNJ « humains »** : personnalités (calme, pressé, nerveux, distrait, prudent, âgé), colère et stress, temps de réaction, klaxon, gestes, constat, poursuite, délit de fuite, bulles de dialogue, clignotants, warnings
- **Crash réaliste** : déformation selon vitesse et angle, rayures jusqu'au métal, vitres, pièces arrachées, moteur en feu, conducteur articulé, ceinture, airbags, éjection
- **Crash tests** (frontal, décalé 40 %, poteau, latéral, tonneaux sur chariot, falaise) + **replay** au ralenti (P)
- **Multijoueur** jusqu'à 8 (menu M → Créer une partie, partager le lien `?room=CODE`)
- Clavier, **manette** et **tactile** (mode paysage)

Commandes : ZQSD/flèches, Espace frein à main, K klaxon, M menu, L crash test, P replay, C caméra, R réparer, T ralenti, H aide.
Manette : gâchettes = gaz/frein, stick gauche = direction, A frein à main, X klaxon, Y caméra, B réparer, Start menu, Select replay.

Local : `node serve.js` puis http://localhost:8181

Crédits : voitures « Low poly model » par Daniel Zhabotinsky (Sketchfab), licence CC-BY 4.0. Réseau : PeerJS.
