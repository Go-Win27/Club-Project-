<?php

namespace App\Enums;

enum Permission: string
{
    // Club
    case ClubsView = 'clubs.view';
    case ClubsUpdate = 'clubs.update';
    case ClubsDelete = 'clubs.delete';
    case ClubsManageMembers = 'clubs.manage_members';
    case MembersInvite = 'members.invite';

    // Workspace
    case WorkspaceAccess = 'workspace.access';

    // Events
    case EventsView = 'events.view';
    case EventsCreate = 'events.create';
    case EventsUpdate = 'events.update';
    case EventsDelete = 'events.delete';
    case EventsManageRegistrations = 'events.manage_registrations';
    case EventsCheckin = 'events.checkin';

    // Communications
    case EmailsSend = 'emails.send';
    case NotificationsSend = 'notifications.send';
    case TemplatesManage = 'templates.manage';

    // Certificates, attendance, media
    case CertificatesIssue = 'certificates.issue';
    case AttendanceManage = 'attendance.manage';
    case MediaUpload = 'media.upload';
    case ReportsView = 'reports.view';

    // Letters
    case LettersView = 'letters.view';
    case LettersCreate = 'letters.create';
    case LettersSend = 'letters.send';

    // Documents vault (every active member can view + upload; this manages everything)
    case DocumentsManage = 'documents.manage';

    // Platform
    case PlatformManageInvites = 'platform.manage_invites';
    case PlatformManageClubs = 'platform.manage_clubs';
}
