# Változások

## 2.5.1 – 2026-12-08

### Javítások

- A telepített PWA service workere a kisbetűs `/propertydatasheet/` címen sem a fotólapot
  tölti be.

## 2.5.0 – 2026-12-08

### Újdonságok

- Új `/propertyDataSheet` aloldal (POC) privát értékbecslési munkák rögzítéséhez: piaci
  összehasonlító, hozam- és költségalapú számítás, súlyozott forgalmi érték, nyomtatható
  értékbecslés, helyi mentés és JSON-munkafájl.
- A képbetöltés képenként követi az eredményt; folyamatban lévő betöltés alatt új betöltés
  nem indítható.

### Dokumentáció és üzemeltetés

- Helyi automatizálási felület (csak fejlesztői módban, `VITE_PHOTOSHEET_AUTOMATION=1` és
  `127.0.0.1` esetén) a betöltési állapot, cím, feliratok és sorrend kezeléséhez.
- OpenAPI-leírás a Netlify Function végpontokhoz (`documentation/openapi.yaml`).
- A Vite build több oldalas lett; a Netlify és a PWA routing kiszolgálja a `/propertyDataSheet` útvonalat.

## 2.4.0 – 2026-11-30

### Újdonságok

- GPS-hely alapján cím- és helyrajziszám-javaslat kérhető.
- Kézi címmegadás után automatikus cím- és HRSZ-feloldás indul.
- Fotók EXIF GPS-adataiból is betölthető címjavaslat.
- Sorozatfotózás közvetlen kameraképpel, képenkénti letöltéssel és kamera-újraindítással.
- Külön, megerősítést kérő villanyóra-ellenőrzés az OpenAI képelemzésével.

### Dokumentáció és üzemeltetés

- Frissült a README és a részletes használati útmutató az új helymeghatározási,
  kamerás és AI-funkciókkal.
- A Netlify fejlesztői és production végpontjai külön útvonalakon szolgálják ki
  az OpenStreetMap és a Lechner HRSZ-kereséseit.
- Az OpenAI HTTP 401 hibái célzott konfigurációs hibaüzenetet adnak.

### Adatvédelem

- A GPS- és címkeresés csak a felhasználó által indított műveletkor küld
  koordinátát vagy címet a külső szolgáltatásoknak.
- A kamerával készült fotók nem kapnak automatikusan GPS-metaadatot.
- A villanyóra-ellenőrzés nem továbbít címet vagy helyrajzi számot.
