# Változások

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
