-- Staging hotfix: Postgres ARE word boundary for HTML allowlist.
-- Defect: \b is backspace in Postgres, so allowlisted tags were stripped.
-- Fix: use \y. APP tokenizer remains authoritative; SQL is defense-in-depth.
-- Production: NOT applied until separate owner YES on the sealed terms_v1 candidate.

begin;

create or replace function public._sp_seller_commission_terms_sanitize_html(p_raw text)
returns text
language plpgsql
immutable
security definer
set search_path to 'public'
as $function$
declare
  v_html text := coalesce(p_raw, '');
begin
  if length(trim(v_html)) = 0 then
    return '';
  end if;

  -- Remove dangerous blocks / tags.
  v_html := regexp_replace(v_html, '<script[\s\S]*?</script>', '', 'gi');
  v_html := regexp_replace(v_html, '<style[\s\S]*?</style>', '', 'gi');
  v_html := regexp_replace(v_html, '<!--[\s\S]*?-->', '', 'g');
  v_html := regexp_replace(
    v_html,
    '</?(?:iframe|object|embed|form|input|button|svg|math|link|meta|base|textarea|select)[^>]*>',
    '',
    'gi'
  );

  -- Strip event-handler attributes.
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*"[^"]*"', '', 'gi');
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*''[^'']*''', '', 'gi');
  v_html := regexp_replace(v_html, '\s+on[a-zA-Z]+\s*=\s*[^\s>]+', '', 'gi');

  -- Neutralize javascript:/data: URLs in href/src.
  v_html := regexp_replace(
    v_html,
    '(href|src)\s*=\s*("|'')\s*(javascript|data|vbscript)\s*:',
    '\1=\2rejected:',
    'gi'
  );

  -- Drop disallowed tags while keeping allowlisted structure markers.
  -- Postgres ARE: use \y (word boundary). \b is backspace and incorrectly strips allowlisted tags.
  v_html := regexp_replace(
    v_html,
    '</?(?!(?:h[1-4]|p|br|strong|b|em|i|u|ul|ol|li|a|blockquote|div|span)\y)[a-zA-Z0-9]+[^>]*>',
    '',
    'gi'
  );

  return trim(v_html);
end;
$function$;

revoke all on function public._sp_seller_commission_terms_sanitize_html(text) from public, anon, authenticated;

commit;
