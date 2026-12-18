const EventClass = require('../models/EventClass');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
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
      await Ticket.markExpiredForEventClass(cls.id);
    }
  }
}

module.exports = new EventClassService();
