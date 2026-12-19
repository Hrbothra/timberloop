/**
 * API Connectors — Timberloop / Focus Forge
 * 
 * Pre-built connector patterns for external services.
 * Each connector follows the project's established patterns:
 * - Environment variable configuration
 * - Error handling conventions
 * - Request/response typing patterns
 * - Idempotent request support
 */

// ============================================
// Example: Email Service Connector (Mailtrap/SendGrid stub)
// ============================================

export class EmailConnector {
  constructor() {
    this.service = process.env.EMAIL_SERVICE || 'sendgrid';
    this.apiKey = process.env.EMAIL_API_KEY;
    this.fromAddress = process.env.EMAIL_FROM_ADDRESS || 'no-reply@timberloop.dev';
  }

  // Send a focus session completion email
  async sendSessionCompletionEmail({ userEmail, sessionDuration, rewards }) {
    if (this.service === 'sendgrid') {
      return this.sendViaSendGrid({ userEmail, sessionDuration, rewards });
    }
    if (this.service === 'mailtrap') {
      return this.sendViaMailtrap({ userEmail, sessionDuration, rewards });
    }
    // Default: log (development only)
    console.log('📧 Email would be sent:', { userEmail, sessionDuration, rewards });
    return { success: true, logged: true };
  }

  // Send via SendGrid
  async sendViaSendGrid({ userEmail, sessionDuration, rewards }) {
    if (!this.apiKey) {
      console.warn('SendGrid API key not configured');
      return { success: false, reason: 'missing_api_key' };
    }

    const payload = {
      personalizations: [
        {
          to: [{ email: userEmail }],
          dynamic_template_id: 'd-email-session-completion',
        },
      ],
      from: {
        email: this.fromAddress,
      },
      dynamic_template_data: {
        userName: userEmail.split('@')[0] || 'User',
        sessionDuration: `${sessionDuration} minutes`,
        xpEarned: rewards.xp,
        currencyEarned: rewards.currency,
        forestUpdate: 'A new tree has been planted in your forest!',
      },
    };

    // In production, make actual API call
    // const response = await fetch(
    //   'https://api.sendgrid.com/v3/mail/send',
    //   {
    //     method: 'POST',
    //     headers: {
    //       'Authorization': `Bearer ${this.apiKey}`,
    //       'Content-Type': 'application/json',
    //     },
    //     body: JSON.stringify(payload),
    //   }
    // );

    // For now, simulate success
    console.log('📧 SendGrid email payload:', payload);
    return { success: true, method: 'sendgrid' };
  }

  // Send via Mailtrap (sandbox)
  async sendViaMailtrap({ userEmail, sessionDuration, rewards }) {
    if (!this.apiKey) {
      console.warn('Mailtrap API key not configured');
      return { success: false, reason: 'missing_api_key' };
    }

    const payload = {
      from: { email: this.fromAddress },
      to: [{ email: userEmail }],
      subject: `Your focus session is complete! ${rewards.xp} XP earned`,
      text: `Great job! You completed a ${sessionDuration}-minute focus session and earned ${rewards.xp} XP and ${rewards.currency} cosmetic currency.`,
      html: `<p>Great job! You completed a <strong>${sessionDuration}</strong>-minute focus session and earned <strong>${rewards.xp}</strong> XP and <strong>${rewards.currency}</strong> cosmetic currency.</p>`,
    };

    // In production, make actual API call
    console.log('📧 Mailtrap email payload:', payload);
    return { success: true, method: 'mailtrap' };
  }
}

// ============================================
// Example: Analytics Connector (plausible/ga4 stub)
// ============================================

export class AnalyticsConnector {
  constructor() {
    this.service = process.env.ANALYTICS_SERVICE || 'plausible';
    this.apiEndpoint = process.env.ANALYTICS_ENDPOINT || 'https://analytics.timberloop.dev';
  }

  // Track a focus session event
  async trackFocusSession({ userId, sessionDuration, rewards, completedAt }) {
    if (this.service === 'plausible') {
      return this.trackPlausible({ userId, sessionDuration, rewards, completedAt });
    }
    if (this.service === 'ga4') {
      return this.trackGa4({ userId, sessionDuration, rewards, completedAt });
    }
    // Default: no-op (privacy-first by default)
    console.log('📊 Analytics event would be tracked:', { userId, sessionDuration, rewards });
    return { success: true, tracked: false, reason: 'privacy_opting_out' };
  }

  // Track via Plausible
  async trackPlausible({ userId, sessionDuration, rewards, completedAt }) {
    if (!process.env.PLAUSIBLE_DOMAIN) {
      console.warn('Plausible domain not configured');
      return { success: false, reason: 'missing_config' };
    }

    const data = {
      name: 'focus_session_completed',
      // Custom dimensions for rich analytics
      session_duration: `${sessionDuration}`,
      xp_earned: rewards.xp,
      currency_earned: rewards.currency,
      // User identity (pseudo-anonymous)
      user_id: userId,
    };

    try {
      const response = await fetch(
        `${this.apiEndpoint}/event`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Plausible-Domain': process.env.PLAUSIBLE_DOMAIN,
          },
          body: JSON.stringify(data),
          keepalive: true,
        }
      );

      return { 
        success: response.ok, 
        status: response.status,
        method: 'plausible' 
      };
    } catch (error) {
      console.error('Plausible tracking error:', error);
      return { success: false, reason: 'network_error' };
    }
  }

  // Track via GA4 ( Measurement Protocol )
  async trackGa4({ userId, sessionDuration, rewards, completedAt }) {
    const payload = {
      v: '1', // API version
      tid: process.env.GA4_MEASUREMENT_ID, // Measurement ID
      uid: userId, // User ID (requires User-ID feature enabled)
      t: 'event', // Event type
      ec: 'focus_session', // Event category
      ea: 'completed', // Event action
      el: `${sessionDuration}`, // Event label (duration)
      v_: '1', // Custom dimension 1: XP earned
      dv1: `${rewards.xp}`, // Custom dimension 2: currency earned
      dp: `focus_session_completed`, // Custom dimension 3: page path
    };

    const url = `https://www.google-analytics.com/mp/collect`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        // mode: 'no-cors' for privacy-first deployment
      });

      return { success: response.ok, method: 'ga4' };
    } catch (error) {
      console.error('GA4 tracking error:', error);
      return { success: false, reason: 'network_error' };
    }
  }
}

// ============================================
// Export singleton instances for immediate use
// ============================================

export const emailConnector = new EmailConnector();
export const analyticsConnector = new AnalyticsConnector();