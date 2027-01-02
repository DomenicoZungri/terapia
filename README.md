# Terapia
PWA italiana per un paziente e due familiari. Il sito usa il progetto Supabase configurato in app/page.jsx tramite chiave pubblicabile. Per una demo locale temporanea usa NEXT_PUBLIC_DEMO=true in .env.local. Non inserire dati personali nella demo, nel codice o nelle issue. Progetto sperimentale, da verificare prima di qualsiasi utilizzo reale. Mantieni sveglie indipendenti.

## Avvio
Node 24. Esegui `npm ci`, poi `npm run dev`. Per produzione usa `npm run build` e `npm start`. Importa il repository in Vercel come Next.js con ramo main. Non impostare NEXT_PUBLIC_DEMO in produzione.

## Configurazione privata
1. Crea un progetto Supabase in UE. Esegui schema.sql e poi supabase/family.sql nel SQL Editor una volta. Disabilita le registrazioni pubbliche. Crea gli utenti distinti in Authentication. Con il consenso del paziente collega i loro UUID nel SQL Editor, sostituendo i segnaposto.

    insert into public.plans(owner,viewer) values ('UUID_PAZIENTE','UUID_FAMILIARE');

2. Per revocare la lettura imposta viewer a null sulla riga. Il familiare vede anche diario e storico. Ogni utente deve appartenere a una sola coppia. Assegna il secondo familiare tramite family2. Solo i familiari possono scrivere. Per revocare il telefono usa Famiglia → Link autorizzati → Revoca prima di scollegare i familiari.
3. Per cambiare progetto imposta insieme URL e chiave pubblicabile in Vercel come in .env.example e ripeti il deploy. Le altre chiavi sono necessarie solo per gli avvisi. Non esporre service role, CRON_SECRET o chiave VAPID privata al client. Per sviluppo usa .env.local escluso da Git.
4. Configura gli orari quotidiani confermati dal medico in Farmaci. Fuso Europe/Rome. Non gestisce prescrizioni condizionali, variazioni automatiche o dosi al bisogno. Le scorte sono annotazioni manuali. Esporta lo storico con Stampa. L'aggiornamento avviene ogni 15 secondi e richiede rete.

## Telefono del paziente

Eseguire supabase/multiple_devices.sql dopo family.sql e notifications.sql, poi supabase/limit_link.sql. In Famiglia creare e condividere privatamente un link per ciascun telefono o tablet. Il link consente lettura della terapia e compilazione del diario odierno ed è una credenziale, valida fino alla revoca. Non pubblicarlo. Il browser lo salva localmente. Chiunque lo possieda può accedere ai dati visibili al paziente. Revocare i link smarriti. Solo i familiari registrano le assunzioni.

## Avvisi gestiti da Supabase

Il progetto attivo usa supabase/notifications.sql e la funzione terapia-reminders. Chiavi private in Vault, controllo del ticket x-schedule nella funzione con verifica JWT della piattaforma disabilitata. Non abilitare anche il vecchio endpoint Vercel. Per un nuovo ambiente adattare il dominio e il riferimento del progetto, distribuire la funzione e invocare una volta la chiamata net.http_post senza le condizioni sui dispositivi per inizializzare le chiavi. Il cron controlla ogni minuto se sono presenti piani e dispositivi. Le tracce di deduplicazione vengono eliminate dopo 7 giorni.

Su Android installa da Chrome. Su iPhone con iOS 16.4 o successivo usa Safari → Condividi → Aggiungi alla schermata Home. Apri dall'icona e abilita gli avvisi in Famiglia su ciascun dispositivo. Il paziente può abilitare gli avvisi su ogni dispositivo con un link distinto. Disattiva gli avvisi prima di cedere il telefono. Prova con dati simulati prima di inserire dati reali. Avvisi generici all'orario e dopo 10 minuti, al familiare dopo 20 minuti se manca la registrazione. Nessun recupero dopo il cambio di giorno o interruzioni prolungate. Consegna non garantita. Mantieni sveglie indipendenti.

## Foto delle confezioni
Eseguire supabase/photos.sql dopo family.sql sulle nuove installazioni. Da Farmaci i familiari possono aggiungere una foto verificata per ciascun nome completo di formulazione. Usare nomi distinti per farmaci con dosaggi o formulazioni differenti. Le icone sono indicative. Le immagini private vengono ridimensionate nel browser e caricate solo dopo conferma.

## Diario
Applicare supabase/diary.sql dopo multiple_devices.sql. Eseguire supabase/test_diary.sql per un controllo con rollback. Chi possiede il link paziente può leggere e aggiornare le risposte della sola giornata italiana corrente. I familiari leggono lo storico e gestiscono a parte le proprie note. Il diario aperto si aggiorna ogni 12 secondi con rete disponibile. Il servizio di dettatura del browser può elaborare la voce online. L'app salva solo il testo.
