<?php

namespace App\Enums;

enum PlatformRole: string
{
    case PlatformAdmin = 'platform_admin';
    case ClubOwner = 'club_owner';
    case ClubAdmin = 'club_admin';
    case ClubMember = 'club_member';
    case Student = 'student';
}
