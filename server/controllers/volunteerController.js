import Volunteer from '../models/Volunteer.js';

const parseSkills = (skills) => {
  if (Array.isArray(skills)) {
    return skills.map((skill) => String(skill).trim()).filter(Boolean);
  }

  if (typeof skills === 'string') {
    return skills
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean);
  }

  return [];
};

export const getAllVolunteers = async (req, res, next) => {
  try {
    const volunteers = await Volunteer.find({ isActive: true }).sort({ joinedAt: -1 });

    res.status(200).json({
      success: true,
      count: volunteers.length,
      data: volunteers,
    });
  } catch (error) {
    next(error);
  }
};

export const getVolunteerById = async (req, res, next) => {
  try {
    const volunteer = await Volunteer.findById(req.params.id);

    if (!volunteer || !volunteer.isActive) {
      res.status(404);
      throw new Error('Volunteer not found');
    }

    res.status(200).json({
      success: true,
      data: volunteer,
    });
  } catch (error) {
    next(error);
  }
};

export const createVolunteer = async (req, res, next) => {
  try {
    const { name, email, phone, area, city, availability, skills } = req.body;

    if (!name || !email || !phone || !area || !city) {
      res.status(400);
      throw new Error('name, email, phone, area, and city are required');
    }

    const volunteer = await Volunteer.create({
      name,
      email: email.toLowerCase().trim(),
      phone,
      area,
      city,
      availability: availability || 'flexible',
      skills: parseSkills(skills),
    });

    res.status(201).json({
      success: true,
      message: 'Volunteer registered successfully',
      data: volunteer,
    });
  } catch (error) {
    next(error);
  }
};

export const updateVolunteer = async (req, res, next) => {
  try {
    const volunteer = await Volunteer.findById(req.params.id);

    if (!volunteer) {
      res.status(404);
      throw new Error('Volunteer not found');
    }

    const isOwner = req.user && req.user.email && req.user.email.toLowerCase() === volunteer.email.toLowerCase();

    if (!isOwner && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You can only update your own volunteer profile');
    }

    const updatableFields = ['name', 'phone', 'area', 'city', 'availability', 'isActive', 'assignedShift'];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        volunteer[field] = req.body[field];
      }
    });

    if (req.body.skills !== undefined) {
      volunteer.skills = parseSkills(req.body.skills);
    }

    const updatedVolunteer = await volunteer.save();

    res.status(200).json({
      success: true,
      message: 'Volunteer profile updated successfully',
      data: updatedVolunteer,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteVolunteer = async (req, res, next) => {
  try {
    const volunteer = await Volunteer.findById(req.params.id);

    if (!volunteer) {
      res.status(404);
      throw new Error('Volunteer not found');
    }

    const isOwner = req.user && req.user.email && req.user.email.toLowerCase() === volunteer.email.toLowerCase();

    if (!isOwner && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('You can only remove your own volunteer profile');
    }

    await volunteer.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Volunteer removed successfully',
    });
  } catch (error) {
    next(error);
  }
};
