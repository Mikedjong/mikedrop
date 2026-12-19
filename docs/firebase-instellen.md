# Firebase instellen voor "Meespelen op eigen telefoon"

Dit doe je één keer. Het kost ongeveer 10 minuten en is gratis (het Spark-abonnement).
Je hebt een Google-account nodig.

## 1. Project aanmaken

1. Ga naar **console.firebase.google.com** en log in met je Google-account.
2. Klik op **Een project maken** (of **Create a project** / **Get started with a Firebase project**).
3. Projectnaam: `Mike Drop`. Firebase maakt er zelf een unieke ID van, bijvoorbeeld `mike-drop-1a2b3`.
4. Accepteer de voorwaarden en klik **Doorgaan**.
5. **Gemini in Firebase**: mag uit. **Google Analytics**: zet dit **uit** (Mike Drop gebruikt geen analytics).
6. Klik **Project maken** en wacht tot het klaar is. Klik **Doorgaan**.

Je zit nu op het **Spark**-abonnement (gratis). Kies nooit **Upgraden** of **Blaze**: dat is niet nodig.

## 2. Anoniem inloggen aanzetten

1. Links in het menu: **Beveiliging** (Security) → **Authentication**. Klik **Aan de slag** (Get started).
2. Tabblad **Inlogmethode** (Sign-in method).
3. Kies **Anoniem** (Anonymous) uit de lijst, zet de schakelaar **aan** en klik **Opslaan**.

Verder niets aanzetten: geen e-mail, Google of andere inlogmethoden.

## 3. Database aanmaken

1. Links in het menu: **Databases en opslag** (Databases & Storage) → **Realtime Database**.
   (Niet "Firestore": dat is een andere database.)
2. Klik **Database maken** (Create database).
3. Locatie: kies **België (europe-west1)**, zodat de gegevens in Europa staan. Klik **Volgende**.
4. Kies **Starten in vergrendelde modus** (Locked mode) en klik **Inschakelen**.

## 4. Beveiligingsregels plakken

1. In de Realtime Database: tabblad **Regels** (Rules).
2. Haal alles weg wat er staat.
3. Open in de projectmap het bestand `database.rules.json`, kopieer de **hele** inhoud en plak die in het
   regelvenster.
4. Klik **Publiceren** (Publish).

Pas je deze regels later aan, plak dan opnieuw de nieuwste versie van `database.rules.json`.

De regels hebben twee delen: `spellen` (meespelen) en `tv` (het spel op de tv zonder typen). Zegt de tv
"De tv mag de koppeling niet lezen" of je telefoon "Firebase weigert de koppeling met de tv", dan staat het
deel `tv` er nog niet in: plak de regels opnieuw.

## 5. Web-app registreren en de gegevens opzoeken

1. Klik linksboven op het tandwieltje → **Projectinstellingen** (Project settings).
2. Onderaan bij **Je apps**: klik op het icoon **</>** (Web).
3. Bijnaam: `Mike Drop`. Vink **Firebase Hosting niet** aan. Klik **App registreren**.
4. Je ziet nu een stukje code met `const firebaseConfig = { ... }`. Je hebt er twee regels uit nodig:
   - `apiKey: "AIza..."`
   - `databaseURL: "https://mike-drop-...-default-rtdb.europe-west1.firebasedatabase.app"`

   Staat er geen `databaseURL`? Kijk dan in **Realtime Database**: het adres staat bovenaan het
   tabblad **Gegevens** (Data), en begint met `https://` en eindigt op `firebasedatabase.app`.
5. Klik **Doorgaan naar console**. Je hoeft geen bibliotheek te installeren: Mike Drop heeft die niet nodig.

## 6. Stuur deze twee waarden door

- de **apiKey**
- de **databaseURL**

Beide zijn geen geheim: de API-sleutel zegt alleen welk project het is, en Firebase beperkt hem
automatisch tot de Firebase-diensten. De beveiliging zit in de regels van stap 4.
De gegevens komen in `.env` (op je pc) en in `.github/workflows/deploy.yml` (voor de online versie).

## Daarna

- `npm run test:regels` test de regels tegen jouw database: hij maakt een paar anonieme testgebruikers
  en één testspel, probeert toegestane en verboden dingen, en ruimt het testspel weer op.
- Onder **Realtime Database → Gegevens** zie je bij `tv` per gekoppelde tv een regeltje (spelcode en
  tijdstip). Dat blijft staan; verwijderen mag. De tv toont dan weer de QR-code om te koppelen.
- Oude anonieme gebruikers zie je onder **Authentication → Gebruikers**. Ze bevatten geen namen of
  e-mailadressen. Verwijderen mag, maar hoeft niet.
- Firebase stuurt soms e-mails over "onveilige regels" of gebruik. Bij de regels van Mike Drop hoort
  dat niet; krijg je zo'n melding, kijk dan of de regels van stap 4 nog kloppen.
