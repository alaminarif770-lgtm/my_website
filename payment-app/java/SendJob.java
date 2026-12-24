package com.payverify.gateway;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class SendJob extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                Gate.start(SendJob.this);
                Gate.catchUp(SendJob.this);
                boolean sent = Gate.flush(SendJob.this);
                Gate.ping(SendJob.this);
                jobFinished(params, !sent && params.getJobId() == Gate.JOB_NOW);
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
