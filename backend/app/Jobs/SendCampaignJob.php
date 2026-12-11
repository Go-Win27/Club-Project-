<?php

namespace App\Jobs;

use App\Models\EmailCampaign;
use App\Services\CampaignService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendCampaignJob implements ShouldQueue
{
    use Queueable;

    public function __construct(public int $campaignId) {}

    public function handle(CampaignService $campaigns): void
    {
        $campaign = EmailCampaign::find($this->campaignId);
        if ($campaign) {
            $campaigns->deliver($campaign);
        }
    }
}
