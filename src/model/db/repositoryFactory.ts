// Repository factory — switches between local mock and Supabase implementations.
// Set EXPO_PUBLIC_USE_LOCAL_DATA=false in .env to use Supabase.
// Defaults to local (true) so the app works without a live Supabase connection.
//
// All ViewModel hooks should import repositories from here, never directly from
// individual repository files.
import { eventRepositoryLocal } from '../event/eventRepositoryLocal'
import { eventRepositorySupabase } from '../event/eventRepositorySupabase'
import { associationRepositoryLocal } from '../association/associationRepositoryLocal'
import { associationRepositorySupabase } from '../association/associationRepositorySupabase'
import { userRepositoryLocal } from '../user/userRepositoryLocal'
import { userRepositorySupabase } from '../user/userRepositorySupabase'

const useLocal = process.env.EXPO_PUBLIC_USE_LOCAL_DATA !== 'false'

export const eventRepository = useLocal ? eventRepositoryLocal : eventRepositorySupabase

export const associationRepository = useLocal
  ? associationRepositoryLocal
  : associationRepositorySupabase

export const userRepository = useLocal ? userRepositoryLocal : userRepositorySupabase
