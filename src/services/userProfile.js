import { supabase } from '../lib/supabase'

/**
 * Fetch the full profile row for a given auth user.
 * Returns null (not an error) when no row exists yet.
 */
export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .single()

  // PGRST116 = "no rows returned" — perfectly normal for first-time users
  if (error && error.code !== 'PGRST116') throw error
  return data ?? null
}

/**
 * Fetch a profile by username (used for public profile pages).
 * Returns null when not found. Caller checks is_public.
 */
export async function getProfileByUsername(username) {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('username', username)
    .single()

  if (error && error.code !== 'PGRST116') throw error
  return data ?? null
}

/**
 * Returns true if the username is not yet taken.
 */
export async function checkUsernameAvailable(username) {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle()

  if (error) throw error
  return data === null
}

/**
 * Insert a brand-new profile row (first upload for this user).
 */
export async function createProfile(userId, username, movies) {
  const { data, error } = await supabase
    .from('user_profiles')
    .insert({ user_id: userId, username, movies })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Update movies on an existing profile row.
 * Clears taste_summary so it gets regenerated from the new data.
 */
export async function updateMovies(userId, movies) {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ movies, taste_summary: null, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Persist a generated taste summary back to the profile cache.
 */
export async function saveTasteSummary(userId, summary) {
  const { error } = await supabase
    .from('user_profiles')
    .update({ taste_summary: summary })
    .eq('user_id', userId)

  if (error) throw error
}
