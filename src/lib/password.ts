import bcrypt from 'bcrypt'

const SALT_ROUNDS = 10

// Compared against when there is no real hash (unknown code, unclaimed code),
// so a miss costs the same bcrypt time as a wrong password. Its plain text was
// random and discarded; it never matches anything. Same cost factor as above.
export const DUMMY_PASSWORD_HASH = '$2b$10$RPH8Pue6TmkCIUG5odgiWOhUmkB1yKpSuE0coJUucWq9K.3o7hQ.K'

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS)
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}