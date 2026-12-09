# LocalLens Monitoring and Alerting

## System Metric

- Metric: API response time
- Threshold: 2000 ms
- Reason: Slow responses may negatively affect
  the user experience.

### Response Steps

1. Check backend logs.
2. Check database performance.
3. Identify slow API requests.
4. Fix the issue and test again.

## Business Metric

- Metric: Booking failure rate
- Threshold: 20%
- Minimum sample: 5 booking attempts
- Reason: A high failure rate may indicate
  problems with the booking process.

### Response Steps

1. Check booking error logs.
2. Verify slot availability.
3. Check database constraints.
4. Identify and resolve repeated failures.

## AI Metric

- Metric: AI response time
- Threshold: 5000 ms
- Reason: Long AI response times may negatively
  affect the user experience.

### Response Steps

1. Check the AI API connection.
2. Review AI request logs.
3. Check timeout and fallback behavior.
4. Retest the AI feature.

## Notifications

Alerts are sent through a Telegram bot.
Each notification includes the metric,
current value and threshold.

A 60-second cooldown prevents repeated alerts
for the same metric.