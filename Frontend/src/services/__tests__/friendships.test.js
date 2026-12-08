import { describe, it, expect, vi, beforeEach } from 'vitest'
import { supabase } from '../../lib/supabaseClient.js'

import {
  getMyFriendships,
  getFriendship,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriendship,
} from '../friendships.js'

// Mock Supabase to prevent changes to the live database.
vi.mock('../../lib/supabaseClient.js', () => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}))

const requesterId = 5
const addresseeId = 9
const friendshipId = 10

const pendingFriendship = {
  friendship_id: friendshipId,
  other_userdata_id: addresseeId,
  username: 'ProfileFriendTest',
  status: 'pending',
  direction: 'sent',
}

const acceptedFriendship = {
  friendship_id: 11,
  other_userdata_id: 12,
  username: 'AnotherPlayer',
  status: 'accepted',
  direction: 'received',
}

let insertMock
let updateMock
let deleteMock
let eqMock
let selectMock
let maybeSingleMock

beforeEach(() => {
  vi.resetAllMocks()

  supabase.rpc.mockResolvedValue({
    data: [pendingFriendship, acceptedFriendship],
    error: null,
  })

  insertMock = vi.fn().mockResolvedValue({
    error: null,
  })

  maybeSingleMock = vi.fn().mockResolvedValue({
    data: { friends_id: friendshipId },
    error: null,
  })

  selectMock = vi.fn().mockReturnValue({
    maybeSingle: maybeSingleMock,
  })

  eqMock = vi.fn()

  eqMock.mockReturnValue({
    eq: eqMock,
    select: selectMock,
  })

  updateMock = vi.fn().mockReturnValue({
    eq: eqMock,
  })

  deleteMock = vi.fn().mockReturnValue({
    eq: eqMock,
  })

  supabase.from.mockReturnValue({
    insert: insertMock,
    update: updateMock,
    delete: deleteMock,
  })
})

describe('getMyFriendships', () => {
  it('returns the current player friendships', async () => {
    await expect(getMyFriendships()).resolves.toEqual([
      pendingFriendship,
      acceptedFriendship,
    ])
  })

  it('calls the correct RPC function', async () => {
    await getMyFriendships()

    expect(supabase.rpc).toHaveBeenCalledWith(
      'get_my_friendships'
    )
  })

  it('returns an empty array when no friendships exist', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await expect(getMyFriendships()).resolves.toEqual([])
  })

  it('returns an empty array when data is null', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: null,
    })

    await expect(getMyFriendships()).resolves.toEqual([])
  })

  it('throws when the RPC fails', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Database error' },
    })

    await expect(getMyFriendships())
      .rejects.toThrow('Database error')
  })
})

describe('getFriendship', () => {
  it('returns a matching pending friendship', async () => {
    await expect(getFriendship(addresseeId))
      .resolves.toEqual(pendingFriendship)
  })

  it('returns a matching accepted friendship', async () => {
    await expect(getFriendship(12))
      .resolves.toEqual(acceptedFriendship)
  })

  it('returns null when no relationship exists', async () => {
    await expect(getFriendship(99))
      .resolves.toBeNull()
  })

  it('returns null when the friendship list is empty', async () => {
    supabase.rpc.mockResolvedValue({
      data: [],
      error: null,
    })

    await expect(getFriendship(addresseeId))
      .resolves.toBeNull()
  })

  it.each([0, -1, 1.5, '9', null, undefined])(
    'rejects an invalid player ID: %s',
    async (id) => {
      await expect(getFriendship(id))
        .rejects.toThrow('Invalid friendship or player ID.')

      expect(supabase.rpc).not.toHaveBeenCalled()
    }
  )

  it('propagates friendship retrieval errors', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Retrieval failed' },
    })

    await expect(getFriendship(addresseeId))
      .rejects.toThrow('Retrieval failed')
  })
})

describe('sendFriendRequest', () => {
  it('successfully sends a friend request', async () => {
    await expect(
      sendFriendRequest(requesterId, addresseeId)
    ).resolves.toBeUndefined()
  })

  it('inserts into the correct table', async () => {
    await sendFriendRequest(requesterId, addresseeId)

    expect(supabase.from).toHaveBeenCalledWith(
      'friendships'
    )

    expect(insertMock).toHaveBeenCalledWith({
      requester: requesterId,
      addressee: addresseeId,
    })
  })

  it('prevents sending a friend request to yourself', async () => {
    await expect(
      sendFriendRequest(requesterId, requesterId)
    ).rejects.toThrow(
      'You cannot send a friend request to yourself.'
    )

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it.each([0, -1, 1.5, '5', null, undefined])(
    'rejects an invalid requester ID: %s',
    async (id) => {
      await expect(
        sendFriendRequest(id, addresseeId)
      ).rejects.toThrow('Invalid friendship or player ID.')

      expect(supabase.from).not.toHaveBeenCalled()
    }
  )

  it.each([0, -1, 1.5, '9', null, undefined])(
    'rejects an invalid addressee ID: %s',
    async (id) => {
      await expect(
        sendFriendRequest(requesterId, id)
      ).rejects.toThrow('Invalid friendship or player ID.')

      expect(supabase.from).not.toHaveBeenCalled()
    }
  )

  it('handles duplicate friendship requests', async () => {
    insertMock.mockResolvedValue({
      error: {
        code: '23505',
        message: 'Unique constraint violation',
      },
    })

    await expect(
      sendFriendRequest(requesterId, addresseeId)
    ).rejects.toThrow(
      'A friendship or friend request already exists.'
    )
  })

  it('throws when inserting a request fails', async () => {
    insertMock.mockResolvedValue({
      error: {
        code: '42501',
        message: 'Permission denied',
      },
    })

    await expect(
      sendFriendRequest(requesterId, addresseeId)
    ).rejects.toThrow('Permission denied')
  })
})

describe('acceptFriendRequest', () => {
  it('successfully accepts a pending request', async () => {
    await expect(
      acceptFriendRequest(friendshipId)
    ).resolves.toBeUndefined()
  })

  it('updates the correct table and friendship', async () => {
    await acceptFriendRequest(friendshipId)

    expect(supabase.from).toHaveBeenCalledWith(
      'friendships'
    )

    expect(updateMock).toHaveBeenCalledWith({
      status: 'accepted',
    })

    expect(eqMock).toHaveBeenNthCalledWith(
      1, 'friends_id', friendshipId
    )

    expect(eqMock).toHaveBeenNthCalledWith(
      2, 'status', 'pending'
    )

    expect(selectMock).toHaveBeenCalledWith(
      'friends_id'
    )

    expect(maybeSingleMock).toHaveBeenCalledTimes(1)
  })

  it.each([0, -1, 1.5, '10', null, undefined])(
    'rejects an invalid friendship ID: %s',
    async (id) => {
      await expect(
        acceptFriendRequest(id)
      ).rejects.toThrow('Invalid friendship or player ID.')

      expect(supabase.from).not.toHaveBeenCalled()
    }
  )

  it('throws when the request is no longer available', async () => {
    maybeSingleMock.mockResolvedValue({
      data: null,
      error: null,
    })

    await expect(
      acceptFriendRequest(friendshipId)
    ).rejects.toThrow(
      'This friend request is no longer available.'
    )
  })

  it('throws when accepting a request fails', async () => {
    maybeSingleMock.mockResolvedValue({
      data: null,
      error: { message: 'Update failed' },
    })

    await expect(
      acceptFriendRequest(friendshipId)
    ).rejects.toThrow('Update failed')
  })
})

describe('removeFriendship', () => {
  it('successfully declines a pending request', async () => {
    await expect(
      removeFriendship(friendshipId, 'pending')
    ).resolves.toBeUndefined()
  })

  it('successfully removes an accepted friend', async () => {
    await expect(
      removeFriendship(friendshipId, 'accepted')
    ).resolves.toBeUndefined()
  })

  it.each(['pending', 'accepted'])(
    'deletes the correct friendship with status %s',
    async (status) => {
      await removeFriendship(friendshipId, status)

      expect(supabase.from).toHaveBeenCalledWith(
        'friendships'
      )

      expect(deleteMock).toHaveBeenCalledTimes(1)

      expect(eqMock).toHaveBeenNthCalledWith(
        1, 'friends_id', friendshipId
      )

      expect(eqMock).toHaveBeenNthCalledWith(
        2, 'status', status
      )

      expect(selectMock).toHaveBeenCalledWith(
        'friends_id'
      )

      expect(maybeSingleMock).toHaveBeenCalledTimes(1)
    }
  )

  it.each([0, -1, 1.5, '10', null, undefined])(
    'rejects an invalid friendship ID: %s',
    async (id) => {
      await expect(
        removeFriendship(id, 'pending')
      ).rejects.toThrow('Invalid friendship or player ID.')

      expect(supabase.from).not.toHaveBeenCalled()
    }
  )

  it.each(['blocked', 'invalid', '', null, undefined])(
    'rejects an invalid friendship status: %s',
    async (status) => {
      await expect(
        removeFriendship(friendshipId, status)
      ).rejects.toThrow('Invalid friendship status.')

      expect(supabase.from).not.toHaveBeenCalled()
    }
  )

  it('throws when the friendship no longer exists', async () => {
    maybeSingleMock.mockResolvedValue({
      data: null,
      error: null,
    })

    await expect(
      removeFriendship(friendshipId, 'accepted')
    ).rejects.toThrow(
      'This friendship is no longer available.'
    )
  })

  it('throws when deleting a friendship fails', async () => {
    maybeSingleMock.mockResolvedValue({
      data: null,
      error: { message: 'Delete failed' },
    })

    await expect(
      removeFriendship(friendshipId, 'pending')
    ).rejects.toThrow('Delete failed')
  })
})