const EventClass = require('../models/EventClass');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const { prisma } = require('../config/database');
const { ApiError } = require('../utils');

class EventClassService {
  async listByEvent(eventId) {
    const event = await Event.findById(eventId);
    if (!event) throw ApiError.notFound('Event not found');

    const classes = await EventClass.findByEventId(eventId);
    return { classes };
  }

  async create(eventId, data) {
    const event = await Event.findById(eventId);
    if (!event) throw ApiError.notFound('Event not found');

    const existing = await EventClass.findUniqueByEventAndName(eventId, data.name);
    if (existing) throw ApiError.conflict('Class name already exists for this event');

    if (data.capacity !== undefined && data.capacity !== null && data.capacity < 0) {
      throw ApiError.badRequest('Capacity must be non-negative');
    }

    return EventClass.create({
      eventId: Number(eventId),
      name: data.name,
      description: data.description || null,
      location: data.location || null,
      benefits: data.benefits ?? [],
      price: data.price ?? 0,
      capacity: data.capacity ?? null,
      image: data.image || null,
    });
  }

  async update(classId, data) {
    const existing = await EventClass.findById(classId);
    if (!existing) {
      throw ApiError.notFound('Event class not found');
    }

    const updateData = {};
    if (data.name !== undefined) {
      const conflict = await EventClass.findUniqueByEventAndName(existing.eventId, data.name);
      if (conflict && conflict.id !== Number(classId)) {
        throw ApiError.conflict('Class name already exists for this event');
      }
      updateData.name = data.name;
    }
    if (data.description !== undefined) updateData.description = data.description;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.benefits !== undefined) updateData.benefits = data.benefits;
    if (data.price !== undefined) updateData.price = data.price;
    if (data.capacity !== undefined) updateData.capacity = data.capacity;
    if (data.image !== undefined) updateData.image = data.image;

    return EventClass.update(classId, updateData);
  }

  async delete(classId) {
    const existing = await EventClass.findById(classId);
    if (!existing) {
      throw ApiError.notFound('Event class not found');
    }

    await Ticket.markExpiredForEventClass(classId);
    return EventClass.delete(classId);
  }

  async expireTicketsForEvent(eventId) {
    const classes = await EventClass.findByEventId(eventId);
    for (const cls of classes) {
      const result = await Ticket.markExpiredForEventClass(cls.id);
      // Release kapasitas: soldCount -= jumlah ticket yang di-expire
      if (result.count > 0) {
        await prisma.eventClass.update({
          where: { id: cls.id },
          data: { soldCount: { decrement: result.count } },
        });
      }
      // Cari PENDING payments yang punya ticket di event class ini
      // (ticketIds = JSON string, jadi fetch semua PENDING dan filter di JS)
      const pendingPayments = await prisma.payment.findMany({
        where: { status: 'PENDING' },
        select: { id: true, ticketIds: true },
      });
      const expiredTicketIds = await prisma.ticket.findMany({
        where: { eventClassId: cls.id, status: 'EXPIRED' },
        select: { id: true },
      });
      const expiredSet = new Set(expiredTicketIds.map((t) => t.id));
      for (const p of pendingPayments) {
        try {
          const ids = JSON.parse(p.ticketIds || '[]');
          // Tandai EXPIRED jika semua ticket di payment ini sudah EXPIRED
          if (ids.length && ids.every((id) => expiredSet.has(id))) {
            await prisma.payment.update({
              where: { id: p.id },
              data: { status: 'EXPIRED' },
            });
          }
        } catch {}
      }
    }
  }
}

module.exports = new EventClassService();
