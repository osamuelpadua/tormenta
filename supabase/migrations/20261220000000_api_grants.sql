-- Permissões explícitas da API. Projetos novos do Supabase não expõem as
-- tabelas automaticamente, então nada aqui depende dos padrões do projeto.
-- A RLS continua decidindo as linhas; isto decide as operações.

revoke all on
  public.profiles, public.campaigns, public.campaign_members,
  public.characters, public.character_events, public.campaign_notes,
  public.campaign_maps, public.campaign_map_locations
from anon, authenticated;

grant select on
  public.profiles, public.campaigns, public.campaign_members,
  public.characters, public.character_events, public.campaign_notes,
  public.campaign_maps, public.campaign_map_locations
to authenticated;

grant update (display_name) on public.profiles to authenticated;
grant update (name, description, updated_at) on public.campaigns to authenticated;
grant insert, update, delete on public.campaign_notes to authenticated;
grant delete on public.campaign_maps to authenticated;

-- O revoke de anon nas migrações anteriores não bastava: o Postgres concede
-- EXECUTE a PUBLIC, e anon o herda. Só contas executam as funções do app.
revoke execute on function
  public.handle_new_user(),
  public.new_invite_code(),
  public.detach_characters(uuid, uuid),
  public.is_member(uuid),
  public.is_master(uuid),
  public.can_read_character(uuid, uuid),
  public.require_user(),
  public.create_campaign(text, text),
  public.join_campaign(text),
  public.leave_campaign(uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, text),
  public.regenerate_invite(uuid),
  public.save_character(integer, jsonb, jsonb),
  public.delete_character(text),
  public.set_character_campaign(text, uuid),
  public.visible_party_ids(),
  public.add_campaign_map(uuid, text, text, jsonb, text),
  public.update_campaign_map(uuid, integer, text, text),
  public.save_map_location(jsonb, integer),
  public.delete_map_location(uuid, integer),
  public.storage_campaign(text)
from public, anon, authenticated;

-- is_member, is_master, can_read_character e storage_campaign são chamadas
-- pelas políticas de RLS com o papel de quem consulta.
grant execute on function
  public.is_member(uuid),
  public.is_master(uuid),
  public.can_read_character(uuid, uuid),
  public.create_campaign(text, text),
  public.join_campaign(text),
  public.leave_campaign(uuid),
  public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, text),
  public.regenerate_invite(uuid),
  public.save_character(integer, jsonb, jsonb),
  public.delete_character(text),
  public.set_character_campaign(text, uuid),
  public.visible_party_ids(),
  public.add_campaign_map(uuid, text, text, jsonb, text),
  public.update_campaign_map(uuid, integer, text, text),
  public.save_map_location(jsonb, integer),
  public.delete_map_location(uuid, integer),
  public.storage_campaign(text)
to authenticated;
