<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Laravel\Passport\Passport;
use App\Models\User; 
use App\Observers\UserObserver; 

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {

    }
    
    public function boot(): void
    {
        // Passport::tokensExpireIn(now()->addMinutes(15));
        Passport::tokensExpireIn(now()->addSeconds(30));
        Passport::refreshTokensExpireIn(now()->addDays(30));

        User::observe(UserObserver::class);

        //
        Passport::authorizationView('oauth.authorize');

        
    }
}
