cmake_minimum_required(VERSION 3.20)
set(CMAKE_SYSTEM_NAME Generic)
set(CMAKE_TRY_COMPILE_TARGET_TYPE STATIC_LIBRARY)
project(resq_frdm_safety C)

set(MCUX_SDK_ROOT "" CACHE PATH "Path to the extracted MCUXpresso SDK for MCXN236")
set(device "${MCUX_SDK_ROOT}/devices/MCXN236")
set(drivers "${device}/drivers")
set(board "${MCUX_SDK_ROOT}/boards/frdmmcxn236/demo_apps/hello_world")

if(NOT EXISTS "${device}/mcuxpresso/startup_mcxn236.c" OR NOT EXISTS "${board}/board.h")
    message(FATAL_ERROR "MCUX_SDK_ROOT must point to the MCXN236 SDK package containing frdmmcxn236")
endif()

add_executable(resq_frdm_safety
    main_mcxn236.c
    safety_core.c
    "${device}/mcuxpresso/startup_mcxn236.c"
    "${device}/system_MCXN236.c"
    "${board}/clock_config.c"
    "${board}/pin_mux.c"
    "${drivers}/fsl_clock.c"
    "${drivers}/fsl_common.c"
    "${drivers}/fsl_common_arm.c"
    "${drivers}/fsl_gpio.c"
    "${drivers}/fsl_lpadc.c"
    "${drivers}/fsl_lpflexcomm.c"
    "${drivers}/fsl_lpuart.c"
    "${drivers}/fsl_pwm.c"
    "${drivers}/fsl_reset.c"
    "${drivers}/fsl_spc.c"
    "${drivers}/fsl_wwdt.c"
)

target_include_directories(resq_frdm_safety PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${device}"
    "${device}/periph1"
    "${drivers}"
    "${board}"
    "${MCUX_SDK_ROOT}/CMSIS/Core/Include"
)

target_compile_definitions(resq_frdm_safety PRIVATE CPU_MCXN236VDF __MCUXPRESSO __USE_CMSIS)
set(arch_flags -mcpu=cortex-m33 -mthumb -mfpu=fpv5-sp-d16 -mfloat-abi=hard)
target_compile_options(resq_frdm_safety PRIVATE ${arch_flags} -Os -Wall -Wextra -ffunction-sections -fdata-sections)
target_link_options(resq_frdm_safety PRIVATE
    ${arch_flags} -nostartfiles -Wl,--gc-sections
    --specs=nano.specs --specs=nosys.specs
)
set_target_properties(resq_frdm_safety PROPERTIES SUFFIX ".elf")
