import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { User } from '../models/User.js'

const router = Router()

const isMongoConnected = () => mongoose.connection.readyState === 1
const usersFilePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/users.json')

const hashPassword = (password) => {
  const salt = randomBytes(16).toString('hex')
  const hashedPassword = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hashedPassword}`
}

const verifyPassword = (password, passwordHash) => {
  const [salt, storedHash] = passwordHash.split(':')

  if (!salt || !storedHash) {
    return false
  }

  const hashedPasswordBuffer = scryptSync(password, salt, 64)
  const storedHashBuffer = Buffer.from(storedHash, 'hex')

  if (hashedPasswordBuffer.length !== storedHashBuffer.length) {
    return false
  }

  return timingSafeEqual(hashedPasswordBuffer, storedHashBuffer)
}

const readLocalUsers = async () => {
  try {
    const fileContent = await readFile(usersFilePath, 'utf8')
    const users = JSON.parse(fileContent)
    return Array.isArray(users) ? users : []
  } catch (error) {
    if (error.code === 'ENOENT') {
      return []
    }

    throw error
  }
}

const writeLocalUsers = async (users) => {
  await writeFile(usersFilePath, JSON.stringify(users, null, 2))
}

router.post('/signup', async (req, res, next) => {
  try {
    const name = req.body.name?.trim()
    const email = req.body.email?.trim().toLowerCase()
    const password = req.body.password?.trim()
    const mobile = req.body.mobile?.trim()

    if (!name || !email || !password || !mobile) {
      return res.status(400).json({ message: 'Name, email, password, and mobile are required.' })
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' })
    }

    if (isMongoConnected()) {
      const existingUser = await User.findOne({ email }).lean()

      if (existingUser) {
        return res.status(409).json({ message: 'An account already exists with this email.' })
      }

      const user = await User.create({
        name,
        email,
        passwordHash: hashPassword(password),
        mobile,
      })

      return res.status(201).json({
        message: 'Signup successful',
        source: 'mongodb',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
        },
      })
    }

    const users = await readLocalUsers()
    const existingLocalUser = users.find((user) => user.email === email)

    if (existingLocalUser) {
      return res.status(409).json({ message: 'An account already exists with this email.' })
    }

    const localUser = {
      id: randomBytes(12).toString('hex'),
      name,
      email,
      passwordHash: hashPassword(password),
      mobile,
      createdAt: new Date().toISOString(),
    }

    users.push(localUser)
    await writeLocalUsers(users)

    return res.status(201).json({
      message: 'Signup successful',
      source: 'local-file',
      user: {
        id: localUser.id,
        name: localUser.name,
        email: localUser.email,
        mobile: localUser.mobile,
      },
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase()
    const password = req.body.password?.trim()

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' })
    }

    if (isMongoConnected()) {
      const user = await User.findOne({ email }).lean()

      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ message: 'Invalid email or password.' })
      }

      return res.json({
        message: 'Login successful',
        source: 'mongodb',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
        },
      })
    }

    const users = await readLocalUsers()
    const user = users.find((entry) => entry.email === email)

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    return res.json({
      message: 'Login successful',
      source: 'local-file',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
      },
    })
  } catch (error) {
    return next(error)
  }
})

export default router
