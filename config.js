// Konfiguracja bazy Supabase: ta sama baza i te same konta co Zadania RM.
// Zdrowie: każdy zalogowany widzi tylko własne wiersze (tabela zdrowie_rekordy).
// Klucz anon jest publiczny z założenia, dane chronią reguły RLS z pliku setup.sql (projekty/zdrowie-app).
window.RM_CONFIG = {
  supabaseUrl: 'https://wheargbhjhgeccyuphwk.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoZWFyZ2JoamhnZWNjeXVwaHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxOTEwNjIsImV4cCI6MjEwNTc2NzA2Mn0.oyhfar7n0-Rd_M-9t0e0gWvK5_cNeHA6NMEpi6iE36Q',
  vapidPublic: 'BB_rxGMgNoA5ymbWwbuAeov4rLkfS1uqgTJnKC-lXKVWMF2av50BlEiyK8qPwnVpGL7kPCieH8-zdlOXuF6Vqtg'
};
