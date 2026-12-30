import { isObjectIdOrHexString } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

export async function listActivities() {
  return Activity.find().lean();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requestError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Activity details are required', 400);
  }

  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string' ||
    !isObjectIdOrHexString(userId) ||
    typeof teamId !== 'string' ||
    !isObjectIdOrHexString(teamId) ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw requestError('Activity details are invalid', 400);
  }

  const [user, team] = await Promise.all([User.exists({ _id: userId }), Team.exists({ _id: teamId })]);
  if (!user || !team) {
    throw requestError('Activity user or team was not found', 404);
  }

  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Team details are required', 400);
  }

  const { name, mascot } = input;
  const members = input.members === undefined ? [] : input.members;
  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0 ||
    !Array.isArray(members) ||
    members.some((member) => typeof member !== 'string' || !isObjectIdOrHexString(member))
  ) {
    throw requestError('Team details are invalid', 400);
  }

  const memberIds = [...new Set(members)];
  if (memberIds.length > 0 && (await User.countDocuments({ _id: { $in: memberIds } })) !== memberIds.length) {
    throw requestError('One or more team members were not found', 404);
  }

  const team = await Team.create({ name: name.trim(), mascot: mascot.trim(), members });
  return team.toObject();
}

export async function getLeaderboard() {
  const [teams, activityTotals] = await Promise.all([
    Team.find().lean(),
    Activity.aggregate([{ $group: { _id: '$team', totalPoints: { $sum: '$points' } } }]),
  ]);
  const totalsByTeam = new Map(activityTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totalsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw requestError('User was not found', 404);
  }

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const activityCounts = new Map<string, number>();
  for (const activity of activities) {
    activityCounts.set(activity.type, (activityCounts.get(activity.type) ?? 0) + 1);
  }
  const primaryActivity = [...activityCounts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0];
  const fitnessGoal = user.fitnessGoal.trim().toLowerCase();

  return workouts
    .map((workout) => {
      const focus = workout.focus.trim().toLowerCase();
      const matchesGoal = focus === fitnessGoal;
      const matchesActivity = primaryActivity !== undefined && focus === primaryActivity.trim().toLowerCase();
      const reason = primaryActivity
        ? `Recommended for your ${user.fitnessGoal} goal and ${primaryActivity} activity pattern`
        : `Recommended for your ${user.fitnessGoal} goal`;
      return {
        workout: { ...workout, reason },
        score: Number(matchesGoal) * 2 + Number(matchesActivity),
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.workout.title.localeCompare(right.workout.title),
    )
    .map(({ workout }) => workout);
}

export { User };
