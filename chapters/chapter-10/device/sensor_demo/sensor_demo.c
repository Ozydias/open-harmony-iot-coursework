/*
 * sensor_demo.c -- 第 2 章实验：采集、滤波与本地联动
 *
 * 功能：
 *   1. 每秒读取一次 E53_IA1 的温湿度与光照；
 *   2. 三路数据分别做窗口 5 滑动平均；
 *   3. 温度高于 30 ℃ 开电机、低于 28 ℃ 关；
 *      光照低于 100 lx 开补光、高于 150 lx 关；
 *   4. 串口同时输出原始值与滤波值。
 *
 * 依赖：BearPi 官方 E53_IA1 板级支持包（E53_IA1.c / E53_IA1.h）。
 */

#include <stdio.h>
#include <unistd.h>

#include "ohos_init.h"
#include "cmsis_os2.h"
#include "E53_IA1.h"
#include "filter.h"

#define SAMPLE_PERIOD_US  1000000   /* 1 s，实验观察用；教学遥测建议 30 s */

#define TEMP_ON           30.0f
#define TEMP_OFF          28.0f
#define LUX_ON            100.0f
#define LUX_OFF           150.0f

static E53_IA1_Data_TypeDef g_data;
static filter_t g_temp_filter;
static filter_t g_humi_filter;
static filter_t g_lux_filter;
static hi_u8 g_fan_on;
static hi_u8 g_light_on;

static void SensorTask(void *arg)
{
    (void)arg;

    E53_IA1_Init();
    Filter_Init(&g_temp_filter);
    Filter_Init(&g_humi_filter);
    Filter_Init(&g_lux_filter);
    g_fan_on = 0;
    g_light_on = 0;

    printf("[sense] start, period=%d us, win=%d\r\n",
           SAMPLE_PERIOD_US, FILTER_WINDOW);

    while (1) {
        E53_IA1_Read_Data(&g_data);

        float temp = Filter_Add(&g_temp_filter, g_data.Temperature);
        float humi = Filter_Add(&g_humi_filter, g_data.Humidity);
        float lux = Filter_Add(&g_lux_filter, g_data.Lux);

        /* 温度迟滞：30 ℃ 开，28 ℃ 关，避免阈值附近频繁启停 */
        if (g_fan_on == 0 && temp > TEMP_ON) {
            E53_IA1_Motor_Status_Set(ON);
            g_fan_on = 1;
        } else if (g_fan_on == 1 && temp < TEMP_OFF) {
            E53_IA1_Motor_Status_Set(OFF);
            g_fan_on = 0;
        }

        /* 光照迟滞：100 lx 开，150 lx 关 */
        if (g_light_on == 0 && lux < LUX_ON) {
            E53_IA1_Light_Status_Set(ON);
            g_light_on = 1;
        } else if (g_light_on == 1 && lux > LUX_OFF) {
            E53_IA1_Light_Status_Set(OFF);
            g_light_on = 0;
        }

        printf("[sense] raw=%.1f/%.1f/%.0f avg=%.1f/%.1f/%.0f fan=%d light=%d\r\n",
               g_data.Temperature, g_data.Humidity, g_data.Lux,
               temp, humi, lux, g_fan_on, g_light_on);

        usleep(SAMPLE_PERIOD_US);
    }
}

static void SensorEntry(void)
{
    osThreadAttr_t attr = {0};

    attr.name = "SensorTask";
    attr.attr_bits = 0U;
    attr.cb_mem = NULL;
    attr.cb_size = 0U;
    attr.stack_mem = NULL;
    attr.stack_size = 4096;
    attr.priority = 25;

    if (osThreadNew((osThreadFunc_t)SensorTask, NULL, &attr) == NULL) {
        printf("[sense] failed to create SensorTask\r\n");
    }
}

APP_FEATURE_INIT(SensorEntry);
