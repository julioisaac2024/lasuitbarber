-- Defensa extra: el navegador nunca escribe directamente en las tablas (todo pasa por funciones).
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated;
