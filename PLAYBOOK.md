# EZIO — Playbook Instagram et SEO (lu par chaque tâche planifiée)

Ce fichier est la source de vérité des tâches hebdomadaires. Le compte est **@ezio.seo**, piloté via le connecteur Windsor (`instagram`, compte `17841422600250273`). La charte complète vit dans le design system « EZIO Instagram » ; ce fichier en garde l'essentiel.

## Règles non négociables

1. **Rien ne se publie sans l'accord explicite de Noé, contenu par contenu.** L'accord se donne dans la conversation de la tâche hebdomadaire. Un rappel planifié ne publie que le contenu **exactement** approuvé, au créneau approuvé ; tout changement après accord = nouvel accord.
2. **Pas de chiffre inventé.** Toute grille, tout chiffre qui n'est pas une mesure réelle porte « Exemple illustratif » dans le visuel (champ `note`) et « entreprise fictive / données fictives » dans la légende. Aucun nom de client sans accord écrit.
3. **Neutralité fournisseur.** On ne nomme jamais de fournisseur d'IA pour désigner ce qui fait tourner EZIO (« l'IA », « le moteur »). Exception : les assistants **mesurés** (ChatGPT, Gemini, Perplexity) dans la rubrique Visibilité IA, parce qu'ils sont le média du client.
4. **5 hashtags maximum** par post, en fin de légende.
5. **Pas d'automatisation interdite par Instagram** : aucun follow, aucun like, aucun message privé à froid. **Seule exception (décidée par Noé le 12/12/2026)** : la réponse privée automatique à une personne qui a commenté le mot-clé d'un Reel, via l'API officielle de Meta (Private Replies : un message par commentaire, sous 7 jours), par un outil que Noé met en place et dont il valide le texte. **Réponses publiques aux commentaires : automatiques depuis le 14/12/2026 (décision de Noé, la validation une par une est supprimée)**, dans les limites de la section « Commentaires ».
6. **Vouvoiement** dans les carrousels et le reste du compte ; **tutoiement dans les Reels** (vidéo et légende), décidé par Noé le 12/12/2026, comme les Reels qui marchent dans la niche. Ton direct et concret, aucune promesse de résultat en jours.

## Rythme hebdomadaire (heures de Paris)

**Révisé avec Noé le 05/12/2026** (voir « Approche révisée » plus bas) : moins de volume, tout sur les Reels.

| Jour | Contenu | Créneau Paris |
| --- | --- | --- |
| Lundi | Reel Scout | 18 h 00 |
| Mercredi | Reel Scout | 18 h 00 |
| Jeudi | Carrousel (un seul par semaine) | 12 h 00 |
| Vendredi | Reel Scout | 18 h 00 |

Plus de stories tant que le compte a moins de 100 abonnés : personne ne les voit. Le carrousel sert à garnir le profil et à être enregistré, pas à toucher des inconnus.

Paris est à UTC+1 en hiver, UTC+2 en été ; Melbourne à UTC+11 en été austral, UTC+10 sinon. Calculer chaque créneau en UTC au moment de planifier.

## Approche révisée (décidée avec Noé le 05/12/2026)

**Le constat (17/11 → 04/12, 22 publications, 6 abonnés)** : aucun abonnement venu d'une publication, 0 clic sur le lien en bio. Les carrousels touchent 4 à 13 comptes, presque tous abonnés. Seuls les Reels atteignent des inconnus, et seulement quand ils retiennent : « Avis négatif » (151 non-abonnés, 49 % passent avant 3 s) et « La moyenne ment » (110, 41 %) ; les quatre suivants ont 67 à 86 % de passage avant 3 s et 1 à 18 non-abonnés. Instagram teste un Reel sur un petit échantillon d'inconnus et coupe s'il ne retient pas.

**Les règles qui en découlent :**

1. **L'ouverture d'un Reel décide de tout.** La première phrase est un problème vécu par un commerçant, dit et écrit à l'écran en gros dès la première image (« Vous êtes 1er devant chez vous. À 2 km, vous n'existez plus. »). Jamais une notion, un chiffre seul ou un nom de fonction en ouverture (« J+7 », « 3 → 9 », « Cette semaine, EZIO… » ont échoué). Varier le décor de la première seconde d'un Reel à l'autre : la même ouverture Scout + fond sombre, reconnue, fait passer.
2. **Scout n'est pas la première image.** Le premier segment montre la situation (une recherche, une fiche, un avis, une carte) ; Scout entre au deuxième segment en commentateur. Quand c'est possible, la première image est une **vraie** capture (fournie par Noé, ou issue d'un « Audit en direct » consenti) plutôt qu'une maquette.
3. **Reels d'essai (A/B d'ouverture)** : chaque Reel est produit en deux versions qui ne diffèrent que par la première phrase et la première image. **Constaté le 14/12/2026 : Instagram refuse les Reels d'essai à @ezio.seo (« trop peu d'abonnés ») ; tant que c'est le cas, on publie la seule version B (ouverture sur un problème vécu) en Reel normal, décidé par Noé le 18/12.** Quand le compte y aura droit, les deux se publient comme Reels d'essai (`create_video_post` avec `trial_params: {graduation_strategy: "MANUAL"}`) : Instagram ne les montre qu'à des non-abonnés. 48 h après, lire `media_reel_skip_rate` et `media_reach` des deux ; dans le bilan suivant, dire à Noé laquelle partager à ses abonnés (un geste dans l'app Instagram) et consigner l'ouverture gagnante dans `state.json` (champ `hook_test`). Les deux versions sont soumises à l'accord de Noé comme tout contenu.
4. **Du vrai plutôt que de l'illustratif : la série « Audit en direct ».** Un commerçant de l'entourage de Noé accepte **par écrit** (Noé le confirme dans la conversation) qu'on montre sa fiche, sa carte réelle, ce qu'EZIO trouve, puis l'évolution les semaines suivantes. Rien n'est montré sans cet accord écrit. Le Reel identifie le commerçant (`user_tags`) ; un carrousel de la série peut être publié en collaboration (`collaborators` existe sur `create_carousel_post` et `create_image_post`, **pas** sur `create_video_post`). **Décidé avec Noé le 05/12/2026 : la série peut utiliser le compte client nicobat, à condition que rien ne permette de l'identifier.** Concrètement : ni nom (on dit « un artisan » ou « ce client »), ni adresse, ni rue, ni fond de carte lisible ou repère local reconnaissable, ni photo de la fiche, ni avis cité mot pour mot. Les chiffres sont réels (pas de mention « Exemple illustratif ») ; le visuel et la légende portent « Client réel, nom masqué ». Les données viennent de captures du tableau de bord EZIO fournies par Noé dans la conversation : Claude masque le nom et tout élément identifiant avant le rendu, et montre chaque image masquée à Noé avant publication. Aucune autre entreprise réelle sans nouvel accord. Tant qu'aucun commerçant n'a donné son accord, les Reels restent sur des cas illustratifs, avec la règle 2 non négociable n° 2.
5. **Voix** : la voix de synthèse reste la règle. Noé ne montre pas son visage et n'enregistre pas sa voix (décision du 05/12) : ne jamais le lui proposer.
6. **Engagement manuel, par Noé** : 15 minutes par jour à commenter utilement les comptes de commerçants et d'artisans de sa zone. Fait à la main par Noé, ce n'est pas l'automatisation interdite par la règle 5. Claude ne le fait jamais à sa place ; il peut proposer chaque semaine 5 comptes ou sujets pertinents.
7. **Un seul tableau de bord dans le bilan hebdomadaire**, par Reel : part de passage avant 3 s (objectif : **moins de 50 %**), portée auprès des non-abonnés, temps de visionnage moyen ; pour le compte : abonnés et clics sur le lien en bio (`profile_links_taps`). Comparer à la semaine précédente.
8. **Question ouverte** : si la cible principale est l'agence plutôt que l'artisan, LinkedIn est probablement le meilleur canal pour elle ; Instagram vise les commerçants eux-mêmes.

## Reels « écran » (prototype du 12/12/2026, en essai)

Demande de Noé : des vidéos plus réelles, moins artificielles. Direction choisie : **le vrai produit EZIO**, filmé comme un enregistrement d'écran, **sans Scout**.

- `shorts/capture-screens.mjs <capture.json> --state <session>` photographie de vraies pages d'EZIO (largeur téléphone, page entière) et relève les rectangles nommés ; sortie dans `shorts/screens/<nom>.png` + `.json`. Les données viennent d'une **base de démonstration locale** (organisation fictive « Plomberie Durand »), jamais d'un vrai client sans accord ; la vidéo porte « Démo · entreprise fictive ».
- `shorts/render-screen.mjs <spec> [voix] [--preview] [--cuts] [--words]` : défilement, zoom, encadré (`mark`), toucher (`tap`), accroche en encadré blanc dès la première image, sous-titres façon Instagram, carte de fin « Audit gratuit ». Même voix et mêmes options que `render-short.mjs`.
- Limite : la page Positions locales (la carte) a besoin de Google Maps, inaccessible depuis le bac à sable. Pour la rubrique Le radar, il faut des captures fournies par Noé (ou l'accès à Google Maps et une clé).

## Analyse des Reels SEO du 12/12/2026 (doc « Reels SEO GEO AEO — analyse et playbook EZIO »)

Relevé de Noé sur 117 publications et 10 Reels examinés (lien : https://claude.ai/artifact/QJJtDghSrE7ApkdHyazM7r). Ce qui en est **adopté pour la production** :

- Promesse écrite à l'écran dès la première image, compréhensible sans le son ; preuve filmée (l'outil, une vraie réponse, une vraie carte) ; un visuel neuf à chaque idée ; sous-titres mot à mot avec le mot clé surligné (`keywords` dans `render-screen.mjs`).
- **Compteur visible** (« 2/5 ») : champ `steps` de la spec et `step` par segment.
- Durée de référence : 40 à 53 s chez les Reels relevés (et non 20 à 35 s), à condition de changer de visuel à chaque idée.
- Écrire pour l'envoi en message privé (partages ≈ likes chez les meilleurs).
- À ne pas copier : garanties de rang, llms.txt présenté comme recette, pages en masse.

**Décidé par Noé le 12/12/2026 :**
- Appel à l'action des Reels : « Commente MOT-CLÉ » (AUDIT, CHECK, EZIO selon le format), suivi d'une réponse privée automatique par l'API officielle (règle 5 révisée). Tant que l'outil n'est pas en place, Noé répond à la main ; le lien en bio reste la page d'audit.
- Tutoiement dans les Reels (règle 6 révisée).
- On commence par le **Format 1 du doc : le test ChatGPT** (« J'ai demandé le meilleur [métier] de [ville] à ChatGPT »), trois accroches la première semaine. Il faut une capture datée d'une vraie réponse de ChatGPT, fournie par Noé (pas d'accès depuis le bac à sable), et un commerce qui accepte d'être montré, ou nicobat masqué. Rubrique Visibilité IA : l'assistant mesuré peut être nommé (règle 3).
- Toujours sans visage ni voix de Noé : les plans « visage » des Reels relevés sont remplacés par l'écran (format « écran »).
- Le compte est @ezio.seo (le doc écrit @ezioseo).

## Règle de sujet (Noé, 13/12/2026) : chaque Reel vend un service

Un Reel qui explique une règle interne ou un détail technique (« nos articles ne citent que des sources officielles ») ne dit pas au prospect ce qu'il gagne : il passe. Chaque Reel répond à **« qu'est-ce qu'EZIO fait pour moi, et pourquoi ça vaut le prix ? »** :
- un bénéfice client concret et quantifié par le forfait (Solo, 99,90 €/mois : 10 articles, 10 posts Google, jusqu'à 100 réponses aux avis, la grille de positions chaque semaine, la correction automatique d'une chute — chiffres de `STRIPE_PLANS`, jamais inventés) ;
- montré sur le vrai produit (format « pop », `shorts/render-pop.mjs`), du rouge (le problème du commerçant) au vert (c'est réglé) ;
- et un appel à l'action qui mène à l'audit (« Commente AUDIT »).
Les sujets « coulisses » ne passent en Reel que s'ils se traduisent en bénéfice client ; sinon, carrousel ou rien.

## Les 5 rubriques (rotation)

| Rubrique | Eyebrow | Thème | Contenu type |
| --- | --- | --- | --- |
| Le Radar | `Le radar` | Nuit | Grille heatmap commentée, où l'on gagne et où l'on perd |
| Geste SEO local | `Geste SEO local` | **Jour** | Un conseil actionnable sur la fiche Google, les avis, les attributs |
| Boucle fermée | `Auto-healing` | Nuit | Détecter → corriger → re-mesurer, avant/après |
| Visibilité IA | `Visibilité IA` | Nuit | Qui les assistants recommandent, comment être cité |
| Sous le capot | `En coulisses` | Nuit | Une fonction livrée cette semaine (lire les PR fusionnées du repo EZIO), une décision produit |

Depuis le 05/12 : 3 Reels de rubriques différentes et 1 carrousel par semaine, le carrousel alternant thème Jour (Geste SEO local) et Nuit d'une semaine à l'autre. Ne pas répéter une rubrique deux semaines de suite au même créneau. Les sujets déjà publiés sont dans `state.json` : ne jamais refaire un sujet.

## Sources d'inspiration, par ordre de priorité

1. **Les articles publiés sur ezioseo.com** (API publique `https://api.ezioseo.com/api/public/v1/articles/titles`, ou le blog) : un article = un carrousel qui en reprend l'idée et renvoie vers lui.
2. **Les requêtes Search Console** d'ezioseo.com (connecteur Windsor `searchconsole`, compte `sc-domain:ezioseo.com`, champs `query, page, clicks, impressions, ctr, position`) : les questions que les gens tapent sont des sujets de carrousel.
3. **Les PR fusionnées du repo EZIO** de la semaine : rubrique « Sous le capot ».
4. `backlog.md`.

## Production

- Écrire la spec de la semaine dans `specs/AAAA-wNN.json` (format : voir `specs/test.json`), puis `node render.mjs specs/AAAA-wNN.json`.
- Types de slide : `hook` (accroche, 8 à 10 mots max, `*mot*` surligné, un seul), `text` (titre + `bullets` ou `body`), `grid` (heatmap, `note: "Exemple illustratif"` obligatoire si fictive), `proof` via `numeral` + `numeralNote`, `cta` (fond indigo, une seule action : l'audit gratuit, lien en bio).
- Carrousel : 4 à 6 slides, la première est un `hook`, la dernière un `cta`. Post simple : 1 slide `grid`, `text` ou `hook`.
- Stories : format `story`, 1 slide, souvent `cta` ou `text` ; pas de légende possible via l'API.
- Regarder chaque JPEG rendu avant de le proposer : texte qui déborde, chevauchement avec le pied de slide, faute.
- Copier les JPEG dans `public/AAAA-wNN/<id>/<n>.jpg`, commit, push sur `main`. URL publique : `https://raw.githubusercontent.com/Noe-Epi2024/ezio-social/main/public/...` — vérifier avec `curl -sI` (200, `content-type: image/jpeg`) **avant** de proposer la publication.
- **Vidéos (Reels)** : raw.githubusercontent sert les `.mp4` en `application/octet-stream` (vérifié le 14/11). Tenter l'URL raw ; si Windsor/Instagram la refuse, utiliser l'URL GitHub Pages `https://noe-epi2024.github.io/ezio-social/public/...` (à condition que Noé ait activé Pages : Settings → Pages → branche `main`, dossier `/`), sinon prévenir Noé. Ne jamais inventer une autre forme d'hébergement.

## Reels Scout (voix de synthèse)

Scout, la mascotte (design system « EZIO Instagram », § 10 et 11), présente chaque Reel avec la voix de Noé.

1. **Dimanche, dans la session hebdomadaire** : rédiger 3 scripts de 20 à 35 s (une phrase par carte, 7 cartes au plus, la dernière = audit gratuit, lien en bio), chacun avec **deux ouvertures** à tester (voir « Approche révisée », règles 1 à 3). Une spec par Reel : `shorts/AAAA-wNN-<id>.json` (format de `shorts/s01-avis-negatif.json` : texte, carte, expression et geste de chaque phrase). La voix se génère ensuite par synthèse (point 3).
   - **Champs d'ouverture (ajoutés le 05/12)** : sur le premier segment, `"noScout": true` retire Scout (il entre en fondu au segment suivant) et `"hook": "Texte *surligné*"` écrit la phrase-problème en gros en haut de l'écran dès la première image ; la scène du premier segment est alors visible dès l'image 0. Les deux versions A/B d'un Reel = deux specs `shorts/AAAA-wNN-<id>-a.json` / `-b.json` qui ne diffèrent que par le premier segment.
   - Le champ `say` d'un segment donne la graphie lue par la voix quand elle diffère du sous-titre (« Ézio » pour « EZIO », sinon la synthèse le prononce mal).
2. **Rotation** : les Reels suivent les 5 rubriques comme les posts, sans reprendre un sujet de `state.json` ni le sujet d'un post de la même semaine.
3. **Voix de synthèse (décidé avec Noé le 22/11/2026)** : Noé n'enregistre plus. La voix de Scout est la voix « Charon » de la synthèse vocale de Google (`gemini-3.8-flash-tts`), générée phrase par phrase :
   `GEMINI_API_KEY=… python3 shorts/tts-voice.py shorts/<spec>.json out/voix/<id>.wav`, puis `node shorts/render-short.mjs shorts/<spec>.json out/voix/<id>.wav --cuts $(cat out/voix/<id>.wav.cuts) --words out/voix/<id>.wav.words.json`. `--words` cale chaque mot des sous-titres sur la voix. Le service renvoie un WAV complet : son en-tête, lu comme du son, faisait un bruit parasite (corrigé dans `pcm_from`).
   - Prérequis : `generativelanguage.googleapis.com` autorisé dans les domaines de Claude, et une clé AI Studio fournie par Noé pour la session. La clé ne s'écrit jamais dans le dépôt ; sans clé, prévenir Noé et ne pas publier de Reel.
   - L'offre gratuite limite à quelques requêtes par minute : générer les Reels l'un après l'autre (le script attend sur un 429).
   - Une prise trop longue a répété un morceau : le script garde la prise de durée plausible. Si une phrase échoue toujours, la reformuler (S48 : « Votre carte, rue par rue » bouclait sur « rue par rue »).
   - Chaque légende de Reel finit par « Voix de synthèse. » avant les hashtags (l'API ne permet pas de cocher « Infos IA »).
   - Envoyer à Noé la vidéo finale : il valide la voix à l'écoute, Claude ne peut pas écouter.
4. **Montage** d'un audio fourni par Noé (ancienne méthode, si jamais il enregistre de nouveau) :
   - D'abord le nettoyage : `python3 shorts/clean-voice.py <audio> out/voix/<id>.wav [début-fin]`. Il resserre les pauses à 0,65 s, atténue le ton de pièce, réduit le souffle et met la voix à -16 LUFS. Il écrit aussi `<id>.wav.cuts`, les frontières de phrases. Une prise ratée se retire en donnant son intervalle (S48, Reel 03 : `31.0-36.0`) ; pour la repérer, comparer les durées des blocs aux phrases du script.
   - Puis le montage : `node shorts/render-short.mjs shorts/<spec>.json out/voix/<id>.wav --cuts $(cat out/voix/<id>.wav.cuts) [--music assets/music/<piste>]`. Toujours passer `--cuts` : sans lui, la détection automatique a pris une pause interne pour une fin de phrase sur 2 Reels sur 3 en S48 (cartes décalées d'une seconde).
   - Regarder 6 images extraites du MP4 avant de soumettre : la carte doit correspondre au sous-titre.
5. **Musique** : une nappe libre de droits très basse sous la voix (`--music`), uniquement depuis `assets/music/`, des pistes fournies par Noé avec leur licence notée dans `assets/music/LICENCES.md`. Aucune musique sans licence écrite. Pas de piste disponible : voix seule.
6. **Hébergement** : copier le MP4 et sa couverture dans `public/AAAA-wNN/<id>/`, push, vérifier les URL (200). Le MP4 sort en `application/octet-stream` sur raw.githubusercontent, ce qu'Instagram a accepté le 17/11 (Reel 01).
7. **Soumission et publication** : comme les posts (règle 1 non négociable) : vidéo, couverture et légende complète envoyées à Noé, accord explicite, puis rappel `send_later` au créneau avec l'appel exact `create_video_post` (`video_url`, `cover_url`, `caption`, `share_to_feed: true`).

## Légendes

- Ligne 1 = l'accroche, 125 caractères max (ce qui s'affiche avant « plus »).
- 3 à 6 lignes courtes, puis l'appel à l'action vers le **lien en bio** (audit gratuit).
- Fin : 5 hashtags max. Socle : `#seolocal #googlebusinessprofile #googlemaps #referencementlocal #commercelocal` ; en remplacer un ou deux selon le sujet (`#geo`, `#avisclients`, `#artisan`…).

## Publication (Windsor `execute_action`)

- Carrousel : `create_carousel_post` `{image_urls:[…], caption}` (2 à 10 images JPEG, 4:5 à 1,91:1).
- Post simple : `create_image_post` `{image_url, caption}`.
- Story : `create_story` `{image_url}`.
- Reel : `create_video_post` `{video_url, caption, cover_url, share_to_feed:true}`.
- Après chaque publication réussie : ajouter l'entrée dans `state.json` (date, id, rubrique, sujet, media_id si renvoyé), commit, push.
- En cas d'échec : ne pas réessayer en boucle (une seule nouvelle tentative), prévenir Noé avec le message d'erreur.

## Commentaires

**Décidé par Noé le 14/12/2026 : Claude répond seul aux commentaires**, sans validation préalable, via la tâche programmée « Réponses aux commentaires Instagram » (3 passages par jour) et pendant les sessions hebdomadaires.

- Lire les commentaires des 30 derniers jours (Windsor `instagram`, champs `comment_*`). Répondre (`reply_to_comment`) à chaque commentaire d'un tiers sans réponse de @ezio.seo et absent de `state.json` → `comments_handled`. Y consigner chaque commentaire traité (id, date, action, id de la réponse).
- Ton : tutoiement sous un Reel publié depuis le 14/12, vouvoiement ailleurs. Une à trois phrases, utiles et concrètes ; renvoi à l'audit gratuit (lien en bio) seulement si ça vient naturellement.
- Interdits dans une réponse : chiffre ou résultat promis, prix autre que ceux du forfait, nom de fournisseur d'IA pour désigner le moteur, nom de client, lien autre que « lien en bio ».
- **Ne pas répondre, et prévenir Noé** (PushNotification) : commentaire négatif ou plainte, question sur un contrat, un paiement ou un compte client, demande de devis, critique d'EZIO, propos agressifs, sujet sensible ; et tout commentaire du mot-clé d'un Reel (AUDIT, AVIS, CHECK…) tant que la réponse privée automatique n'existe pas : Noé envoie le message privé à la main. Pour un mot-clé, une réponse publique courte reste permise (« Je t'envoie ça en message privé 👋 »).
- 10 réponses au plus par passage. Spam évident : ne pas répondre, le signaler à Noé ; ne jamais masquer ni supprimer un commentaire sans son accord.
- Jamais de like, de follow ni de message privé automatisé (règle 5).

## Windsor

L'essai Windsor se termine vers le **13 décembre 2026**. Au-delà, vérifier que la publication reste disponible sur le plan gratuit (un premier appel en échec le dira) et prévenir Noé avant la fin de l'essai.
