# Terapia
PWA italiana per una coppia di utenti. Il sito usa il progetto Supabase configurato in app/page.jsx tramite chiave pubblicabile. Per una demo locale temporanea usa NEXT_PUBLIC_DEMO=true in .env.local. Non inserire dati personali nella demo, nel codice o nelle issue. Progetto sperimentale, da verificare prima di qualsiasi utilizzo reale. Mantieni sveglie indipendenti.

## Avvio
Node 24. Esegui `npm ci`, poi `npm run dev`. Per produzione usa `npm run build` e `npm start`. Importa il repository in Vercel come Next.js con ramo main. Non impostare NEXT_PUBLIC_DEMO in produzione.

## Configurazione privata
1. Crea un progetto Supabase in UE. Esegui schema.sql nel SQL Editor una volta. Disabilita le registrazioni pubbliche. Crea due utenti distinti in Authentication. Con il consenso del paziente collega i loro UUID nel SQL Editor, sostituendo i segnaposto.

    insert into public.plans(owner,viewer) values ('UUID_PAZIENTE','UUID_FAMILIARE');

2. Per revocare la lettura imposta viewer a null sulla riga. Il familiare vede anche diario e storico. Ogni utente deve appartenere a una sola coppia. Controlla che un terzo account non legga dati e che il familiare non possa scrivere.
3. Per cambiare progetto imposta insieme URL e chiave pubblicabile in Vercel come in .env.example e ripeti il deploy. Le altre chiavi sono necessarie solo per gli avvisi. Non esporre service role, CRON_SECRET o chiave VAPID privata al client. Per sviluppo usa .env.local escluso da Git.
4. Configura gli orari quotidiani confermati dal medico in Farmaci. Fuso Europe/Rome. Non gestisce prescrizioni condizionali, variazioni automatiche o dosi al bisogno. Le scorte sono annotazioni manuali. Esporta lo storico con Stampa. L'aggiornamento avviene ogni 15 secondi e richiede rete.

## Push facoltativo
Genera chiavi con `npx web-push generate-vapid-keys`. Configura le variabili restanti in Vercel, incluso un segreto casuale lungo e un contatto mailto valido. Ripeti il deploy. In Supabase abilita pg_cron e pg_net. Salva nel Vault i segreti terapia_url (origine HTTPS di produzione senza barra finale) e terapia_secret (stesso valore di CRON_SECRET). Esegui nel SQL Editor

```sql
select cron.schedule('terapia-reminders','* * * * *',$$
 select net.http_post(
 url := (select decrypted_secret from vault.decrypted_secrets where name='terapia_url') || '/api/reminders',
 headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='terapia_secret')),
 body := '{}'::jsonb);
$$);
```

Controlla limiti gratuiti e consumi prima di abilitare la pianificazione. Su Android installa da Chrome. Su iPhone con iOS 16.4 o successivo usa Safari → Condividi → Aggiungi alla schermata Home. Apri dall'icona e abilita gli avvisi in Famiglia su ciascun dispositivo. Un dispositivo per utente, disattiva le notifiche nelle impostazioni del dispositivo se lo cedi. Prova con dati simulati prima di inserire dati reali. Avvisi generici all'orario e dopo 10 minuti, al familiare dopo 20 minuti se manca la registrazione. Nessun recupero dopo il cambio di giorno o interruzioni prolungate. Consegna non garantita. Verifica periodicamente gli errori del cron e i permessi. L'app non prescrive dosi.
